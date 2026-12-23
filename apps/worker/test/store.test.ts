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
        await prisma.$executeRaw`TRUNCATE "Event", "BeltMinute", "TypeDayCount", "TypePrice", "StreamPosition", "User" RESTART IDENTITY CASCADE`;
    });
    afterAll(() => prisma.$disconnect());

    test('boxes of one minute are kept together', async () => {
        const first = await store.placeBox(MINUTE, 0, event);
        const second = await store.placeBox(MINUTE, 4, { ...event, type: 'big_edit' });
        expect(await prisma.beltMinute.findMany()).toEqual([
            { minute: MINUTE, slotSeconds: 1, boxes: [[0, 'edit', first!], [4, 'big_edit', second!]] },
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

    test('minutes that were started by the slower belt get the new places, older ones stay', async () => {
        const at = (minutes: number) => new Date(MINUTE.getTime() + minutes * 60_000);
        const boxes = [[0, 'edit', 1], [7, 'edit', 2]];
        await prisma.beltMinute.createMany({ data: [-1, 0, 1].map((minutes) => ({ minute: at(minutes), slotSeconds: 2, boxes })) });
        await store.renumberSlots(at(0.5));
        await store.renumberSlots(at(0.5));
        const id = await store.placeBox(MINUTE, 40, event);
        const moved = [[0, 'edit', 1], [14, 'edit', 2]];
        expect(await prisma.beltMinute.findMany({ orderBy: { minute: 'asc' } })).toEqual([
            { minute: at(-1), slotSeconds: 2, boxes },
            { minute: at(0), slotSeconds: 1, boxes: [...moved, [40, 'edit', id!]] },
            { minute: at(1), slotSeconds: 1, boxes: moved },
        ]);
    });

    test('the same story from two sources gives one event', async () => {
        const story = { ...event, type: 'ai_news' as const, source: 'openai' as const };
        const id = await store.addStory({ event: story, key: 'openai.com/index/gpt' });
        expect(id).toBeNumber();
        expect(await store.addStory({ event: { ...story, source: 'hackernews' }, key: 'openai.com/index/gpt' })).toBeNull();
        expect(await store.placeBox(MINUTE, 0, { ...story, id: id! })).toBe(id);
        expect(await prisma.event.count()).toBe(1);
    });

    test('an earthquake that gets another number stays one box', async () => {
        const quake = { ...event, type: 'earthquake' as const, source: 'usgs' as const };
        const first = await store.addStory({ event: quake, key: 'usgs:nc1', alsoKnownAs: [] });
        expect(first).toBeNumber();
        expect(await store.addStory({ event: quake, key: 'usgs:us2', alsoKnownAs: ['usgs:nc1'] })).toBeNull();
        expect(await store.addStory({ event: quake, key: 'usgs:us3', alsoKnownAs: ['usgs:nc3'] })).toBeNumber();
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
        expect(await store.deleteOld(now)).toEqual({ events: 1, minutes: 1, actions: 0, guests: 0 });
        expect(await store.deleteOld(now)).toEqual({ events: 0, minutes: 0, actions: 0, guests: 0 });
        expect(await prisma.typeDayCount.count()).toBe(1);
    });

    test('guests who stay away for 90 days and old answers are deleted, everything else stays', async () => {
        const now = new Date('2026-12-30T12:00:00Z');
        const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
        const addPlayer = async (isGuest: boolean, lastSeenAt: Date) => {
            const time = { truckReadyAt: now, settledAt: now };
            const { factory } = await prisma.user.create({
                data: {
                    isGuest,
                    lastSeenAt,
                    factory: { create: { moneyCents: 0, warehouseLevel: 1, truckLevel: 1, ...time, takenSlots: [] } },
                },
                include: { factory: true },
            });
            for (const createdAt of [daysAgo(0.9), daysAgo(1.1)]) {
                const idempotencyKey = crypto.randomUUID();
                await prisma.actionLog.create({ data: { factoryId: factory!.id, idempotencyKey, response: {}, createdAt } });
            }
            await prisma.stack.create({ data: { factoryId: factory!.id, type: 'edit', packed: false, count: 1 } });
        };
        await addPlayer(true, daysAgo(91));
        await addPlayer(true, daysAgo(89));
        await addPlayer(false, daysAgo(400));

        // Two at the same time: a retry may meet the first run.
        await Promise.all([store.deleteOld(now), store.deleteOld(now)]);
        expect(await prisma.user.findMany({ orderBy: { lastSeenAt: 'asc' } })).toMatchObject([{ isGuest: false }, { isGuest: true }]);
        const left = [prisma.factory.count(), prisma.stack.count(), prisma.actionLog.count()];
        expect(await Promise.all(left)).toEqual([2, 2, 2]);
    });

    test('counters and the place in the stream are saved together, and never twice', async () => {
        const counts = [{ type: 'edit' as const, day: '2026-12-22', count: 5 }];
        const total = async () => (await prisma.typeDayCount.findFirst())?.count;
        expect(await store.getPosition()).toBeNull();
        expect(await store.saveCounts(counts, { from: null, to: 'a' })).toBe(true);
        expect(await store.saveCounts(counts, { from: 'a', to: 'b' })).toBe(true);
        expect(await total()).toBe(10);

        // A worker that was frozen wakes up and wants to save what its successor has counted again.
        expect(await store.saveCounts(counts, { from: 'a', to: 'c' })).toBe(false);
        expect(await store.saveCounts(counts, { from: null, to: 'c' })).toBe(false);
        expect(await total()).toBe(10);
        expect((await store.getPosition())?.position).toBe('b');

        const wrong = [{ type: 'edit' as const, day: 'not a day', count: 5 }];
        await expect(store.saveCounts(wrong, { from: 'b', to: 'c' })).rejects.toThrow();
        expect((await store.getPosition())?.position).toBe('b');
    });

    test('hot topics of the last hours are known after a restart', async () => {
        const now = new Date();
        await store.placeBox(MINUTE, 0, { ...event, type: 'hot_topic', occurredAt: now });
        await store.placeBox(MINUTE, 1, event);
        expect(await store.getHotTopics(now)).toEqual([{ source: event.source, title: event.title, occurredAt: now }]);
        expect(await store.getHotTopics(new Date(now.getTime() + 7 * 3_600_000))).toEqual([]);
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
        const id = (await store.addStory({ event: story, key: 'key' }))!;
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
