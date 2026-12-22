import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import Redis from 'ioredis';
import { LeaderLock } from '../src/lib/leader-lock';
import { createPrisma, WorldStore } from '../src/store/world-store';
import type { WaitingEvent } from '../src/world/pool';

/** These need a real database. CI has one; locally set TEST_DATABASE_URL (its tables are emptied!). */
const databaseUrl = process.env.TEST_DATABASE_URL;
const redisUrl = process.env.TEST_REDIS_URL;

const MINUTE = new Date('2026-12-22T12:00:00Z');
const event: WaitingEvent = {
    type: 'edit',
    source: 'ukwiki',
    title: "Кам'янець-Подільський",
    url: 'https://uk.wikipedia.org/w/index.php?diff=1',
    occurredAt: MINUTE,
    meta: { bytes: 12 },
};

describe.skipIf(!databaseUrl)('world store', () => {
    const prisma = createPrisma(databaseUrl ?? 'postgresql://none');
    const store = new WorldStore(prisma);
    beforeEach(async () => {
        await prisma.$executeRaw`TRUNCATE "Event", "BeltMinute", "TypeDayCount", "TypePrice" RESTART IDENTITY`;
    });
    afterAll(() => prisma.$disconnect());

    test('boxes of one minute are kept together', async () => {
        const first = await store.placeBox(MINUTE, 0, event);
        const second = await store.placeBox(MINUTE, 4, { ...event, type: 'big_edit' });
        expect(await prisma.beltMinute.findMany()).toEqual([
            { minute: MINUTE, boxes: [[0, 'edit', first!], [4, 'big_edit', second!]] },
        ]);
        expect(await prisma.event.findUnique({ where: { id: first! } })).toMatchObject({
            title: event.title,
            meta: { bytes: 12 },
        });
    });

    test('two workers can not fill the same slot', async () => {
        await store.placeBox(MINUTE, 0, event);
        const results = await Promise.all(Array.from({ length: 5 }, () => store.placeBox(MINUTE, 1, event)));
        expect(results.filter((id) => id !== null)).toHaveLength(1);
        const minute = await prisma.beltMinute.findUniqueOrThrow({ where: { minute: MINUTE } });
        expect(minute.boxes).toHaveLength(2);
    });

    test('the same story from two sources gives one event', async () => {
        const story = { ...event, type: 'ai_news' as const, source: 'openai' as const };
        const id = await store.addStory(story, 'openai.com/index/gpt');
        expect(id).toBeNumber();
        expect(await store.addStory({ ...story, source: 'hackernews' }, 'openai.com/index/gpt')).toBeNull();
        expect(await store.placeBox(MINUTE, 0, { ...story, id: id! })).toBe(id);
        expect(await prisma.event.count()).toBe(1);
    });

    test('daily counters add up', async () => {
        await store.saveCounts([{ type: 'edit', day: '2026-12-22', count: 5 }]);
        await store.saveCounts([
            { type: 'edit', day: '2026-12-22', count: 2 },
            { type: 'edit', day: '2026-12-23', count: 1 },
        ]);
        const rows = await prisma.typeDayCount.findMany({ orderBy: { day: 'asc' } });
        expect(rows.map(({ count }) => count)).toEqual([7, 1]);
    });

    test('old history goes away, counters stay, and a second run changes nothing', async () => {
        const now = new Date('2026-12-30T12:00:01Z');
        await store.placeBox(MINUTE, 0, event);
        await store.placeBox(new Date('2026-12-30T11:00:00Z'), 0, event);
        await prisma.event.updateMany({ where: { id: 1 }, data: { createdAt: MINUTE } });
        await prisma.event.updateMany({ where: { id: 2 }, data: { createdAt: new Date('2026-12-30T11:00:00Z') } });
        await store.saveCounts([{ type: 'edit', day: '2026-01-01', count: 1 }]);
        expect(await store.deleteOld(now)).toEqual({ events: 1, minutes: 1, actions: 0 });
        expect(await store.deleteOld(now)).toEqual({ events: 0, minutes: 0, actions: 0 });
        expect(await prisma.typeDayCount.count()).toBe(1);
    });

    test('prices start to move after a week of counters, step by step', async () => {
        const day = (number: number) => new Date(Date.UTC(2026, 11, number));
        const multiplierOf = async (type: string, number: number) =>
            (await prisma.typePrice.findUnique({ where: { type_day: { type, day: day(number) } } }))?.multiplier;
        const count = (number: number) =>
            store.saveCounts([{ type: 'edit', day: day(number).toISOString().slice(0, 10), count: 1 }]);

        for (let number = 1; number <= 6; number++) await count(number);
        await store.updatePrices(new Date('2026-12-07T05:00:00Z'));
        expect(await multiplierOf('edit', 7)).toBe(1000);

        await count(7);
        await store.updatePrices(new Date('2026-12-08T00:00:00Z'));
        await store.updatePrices(new Date('2026-12-08T23:00:00Z'));
        expect(await multiplierOf('edit', 8)).toBe(1200);
        await store.updatePrices(new Date('2026-12-09T00:00:00Z'));
        expect(await multiplierOf('edit', 9)).toBe(1440);
        // A rare type waits for a month of data.
        expect(await multiplierOf('ai_release', 9)).toBe(1000);
    });

    test('a wrong release becomes news everywhere', async () => {
        const story = { ...event, type: 'ai_release' as const, source: 'openai' as const };
        const id = (await store.addStory(story, 'key'))!;
        const minute = new Date(Math.floor(Date.now() / 60_000) * 60_000);
        await store.placeBox(minute, 0, event);
        await store.placeBox(minute, 1, { ...story, id });
        await store.saveCounts([{ type: 'ai_release', day: '2026-12-22', count: 1 }]);

        expect(await store.markNotRelease(id)).toBe(true);
        expect(await store.markNotRelease(id)).toBe(false);
        const saved = await prisma.beltMinute.findUniqueOrThrow({ where: { minute } });
        expect(saved.boxes).toEqual([[0, 'edit', 2], [1, 'ai_news', id]]);
        const counts = await prisma.typeDayCount.findMany({ orderBy: { type: 'asc' } });
        expect(counts.map(({ type, count }) => [type, count])).toEqual([['ai_news', 1], ['ai_release', 0]]);
    });
});

describe.skipIf(!redisUrl)('leader lock', () => {
    test('only one worker leads, and the next one takes over', async () => {
        const redis = new Redis(redisUrl!);
        const key = `test:leader:${crypto.randomUUID()}`;
        const first = new LeaderLock(redis, key, 5000);
        const second = new LeaderLock(redis, key, 5000);
        expect(await first.acquire()).toBe(true);
        expect(await second.acquire()).toBe(false);
        expect(await second.renew()).toBe(false);
        await second.release();
        expect(await first.renew()).toBe(true);
        await first.release();
        expect(await second.acquire()).toBe(true);
        await second.release();
        redis.disconnect();
    });
});
