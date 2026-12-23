import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { createStarterFactory, SLOT_MS, slotPosition } from '@my-app/engine';
import { toRows } from '@my-app/database';
import type { EventType, LineFilter } from '@my-app/types';
import en from '../messages/en.json';
import uk from '../messages/uk.json';
import { localTime } from '../src/notices/local-time';
import { NoticeStore } from '../src/notices/notice-store';
import { Notifier } from '../src/notices/notifier';
import { StartReplies } from '../src/notices/start-replies';
import { TelegramBot } from '../src/notices/telegram-bot';
import { digestText, noticeText, strangerText, welcomeText } from '../src/notices/texts';
import { createPrisma, WorldStore } from '../src/store/world-store';

const databaseUrl = process.env.TEST_DATABASE_URL;
const TOKEN = '123:secret-token';
/** 12:00 in Prague. */
const NOON = new Date('2026-12-22T11:00:00Z');
const EVENING = new Date('2026-12-22T19:00:30Z');
const later = (minutes: number, from = NOON) => new Date(from.getTime() + minutes * 60_000);

describe('texts', () => {
    const event = { type: 'ai_news' as const, source: 'techcrunch', title: '<b>Tom & "Jerry"</b>', url: 'https://techcrunch.com/?a=1&b=2' };

    test('a title is only text, whatever is in it', () => {
        expect(noticeText(event, 'en')).toBe(
            '<b>AI news</b>\n<a href="https://techcrunch.com/?a=1&amp;b=2">&lt;b&gt;Tom &amp; &quot;Jerry&quot;&lt;/b&gt;</a>\nTechCrunch',
        );
        expect(noticeText({ ...event, type: 'hot_topic', source: 'ukwiki', title: 'Київ' }, 'uk')).toBe(
            '<b>Гаряча тема</b>\n<a href="https://techcrunch.com/?a=1&amp;b=2">Київ</a>\nВікіпедія, українська',
        );
        expect(noticeText({ ...event, type: 'rocket_launch', source: 'launch_library' }, 'uk')).toMatch(/^<b>Запуск ракети<\/b>\n.*\nLaunch Library$/);
    });

    test('the evening list in both languages', () => {
        const events = Array.from({ length: 13 }, (_, i) => ({ title: `T${i}`, url: 'https://openai.com/' }));
        const digest = { events, counts: [{ type: 'edit' as const, count: 8120 }, { type: 'earthquake' as const, count: 54 }], warehouse: { used: 100, total: 100 } };
        const text = digestText(digest, 'uk', 'https://game.example');
        expect(text).toContain('І ще 3 події.');
        expect(text).toContain('Дрібних правок: 8\u00a0120');
        expect(text).toContain('Землетрусів: 54');
        expect(text).toContain('Склад повний, 100/100. Лінії стоять.');
        expect(text.match(/•/g)).toHaveLength(10);
        const empty = digestText({ events: [], counts: [], warehouse: { used: 3, total: 100 } }, 'en', 'https://game.example');
        expect(empty).toContain('Nothing new since the last message.');
        expect(empty).toContain('Warehouse: 3/100.');
    });

    test('the greeting takes its numbers from the rules of the game', () => {
        const text = welcomeText('uk', 'https://game.example');
        expect(text).toContain('до 20 повідомлень на день');
        expect(text).toContain('о 20:00');
        expect(text).toContain('фільтром 2 рівня');
        expect(strangerText('en', 'https://game.example')).toContain('<a href="https://game.example">Open the game</a>');
    });

    test('both languages have the same keys', () => {
        const keys = (tree: object, prefix = ''): string[] =>
            Object.entries(tree).flatMap(([key, value]) =>
                typeof value === 'string' ? `${prefix}${key}` : keys(value as object, `${prefix}${key}.`),
            );
        expect(keys(uk).sort()).toEqual(keys(en).sort());
    });

    test('the clock of the player', () => {
        expect(localTime(EVENING, 'Europe/Prague')).toEqual({ day: '2026-12-22', hour: 20 });
        expect(localTime(EVENING, 'Asia/Tokyo')).toEqual({ day: '2026-12-23', hour: 4 });
        expect(localTime(new Date('2026-12-22T23:30:00Z'), 'Europe/Prague')).toEqual({ day: '2026-12-23', hour: 0 });
    });
});

describe.skipIf(!databaseUrl)('notices', () => {
    const prisma = createPrisma(databaseUrl ?? 'postgresql://none');
    const store = new NoticeStore(prisma);
    const world = new WorldStore(prisma);
    let sent: { chat_id: string; text: string }[] = [];
    let answer: (chatId: string) => Response;
    let server: ReturnType<typeof Bun.serve>;
    let notifier: Notifier;
    let updates: object[] = [];
    let offsets: number[] = [];

    beforeAll(() => {
        server = Bun.serve({
            port: 0,
            fetch: async (request) => {
                if (new URL(request.url).pathname === `/bot${TOKEN}/getUpdates`) {
                    const { offset } = (await request.json()) as { offset: number };
                    offsets.push(offset);
                    await Bun.sleep(5);
                    return Response.json({ ok: true, result: offset === 0 ? updates : [] });
                }
                if (new URL(request.url).pathname !== `/bot${TOKEN}/sendMessage`) return new Response(null, { status: 404 });
                const body = (await request.json()) as { chat_id: string; text: string };
                const response = answer(body.chat_id);
                if (response.ok) sent.push(body);
                return response;
            },
        });
    });
    beforeEach(async () => {
        await prisma.$executeRaw`TRUNCATE "Event", "BeltMinute", "User" RESTART IDENTITY CASCADE`;
        sent = [];
        updates = [];
        offsets = [];
        answer = () => Response.json({ ok: true });
        notifier = new Notifier(store, new TelegramBot(TOKEN, server.url.href.slice(0, -1)), 'https://game.example');
    });
    afterAll(async () => {
        await prisma.$disconnect();
        await server.stop(true);
    });

    const addPlayer = async (chat: string, filter: LineFilter, { hasNotifier = true, full = false, timezone = 'Europe/Prague' } = {}) => {
        const { lines, stacks, machines, ...factory } = toRows({
            ...createStarterFactory(NOON.getTime()),
            machines: hasNotifier ? [{ kind: 'notifier', line: 1, slot: 1 }] : [],
            ...(full && { stacks: [{ type: 'edit' as const, scanned: false, packed: false, count: 100 }] }),
        });
        const { id } = await prisma.user.create({
            data: {
                isGuest: false,
                locale: 'en',
                timezone,
                identities: { create: { provider: 'telegram', providerUserId: chat, telegramId: chat, canMessage: true } },
                factory: {
                    create: {
                        ...factory,
                        lines: { createMany: { data: lines.map((line) => ({ ...line, filterLevel: 3, filter })) } },
                        stacks: { createMany: { data: stacks } },
                        machines: { createMany: { data: machines } },
                    },
                },
            },
        });
        return id;
    };
    /** Puts boxes on the belt, one after another, the first one at the given moment. */
    const addBoxes = async (at: Date, types: EventType[], title = 'Kyiv') => {
        for (const [index, type] of types.entries()) {
            const { minute, slot } = slotPosition(at.getTime() + index * SLOT_MS);
            const source = type.startsWith('ai_') ? 'openai' : 'enwiki';
            const url = 'https://en.wikipedia.org/wiki/Kyiv';
            const id = await world.placeBox(new Date(minute), slot, { type, source, title, url, occurredAt: at, meta: {} });
            await prisma.event.update({ where: { id: id! }, data: { createdAt: at } });
        }
    };
    const HOT: LineFilter = { kind: 'type', type: 'hot_topic' };
    const titles = () => sent.map(({ chat_id, text }) => `${chat_id} ${text.split('\n')[0]}`);

    test('a matching box is sent once, also after a retry and with a full warehouse', async () => {
        await addPlayer('1', HOT, { full: true });
        await addPlayer('2', { kind: 'source', source: 'ai' });
        await addPlayer('3', HOT, { hasNotifier: false });
        await addBoxes(later(0.4), ['edit', 'hot_topic', 'ai_news']);
        await notifier.sendNotices(NOON);
        await notifier.sendNotices(NOON);
        await Promise.all([notifier.sendNotices(later(0.2)), notifier.sendNotices(later(0.2))]);
        expect(titles().sort()).toEqual(['1 <b>Hot topic</b>', '2 <b>AI news</b>']);
    });

    test('an ordinary edit is sent only for a keyword', async () => {
        await addPlayer('1', { kind: 'type', type: 'edit' });
        await addPlayer('2', { kind: 'custom', types: ['edit'], keywords: ['kyiv'] });
        await addPlayer('3', { kind: 'custom', types: ['edit'], keywords: ['prague'] });
        await addBoxes(NOON, ['edit']);
        await notifier.sendNotices(NOON);
        expect(titles()).toEqual(['2 <b>Small edit</b>']);
    });

    test('old boxes are not news', async () => {
        await addPlayer('1', HOT);
        await addBoxes(later(-5), ['hot_topic']);
        await notifier.sendNotices(NOON);
        expect(sent).toEqual([]);
    });

    test('at most 20 a day, the rest is in the evening list, which comes once', async () => {
        await addPlayer('1', HOT);
        await addBoxes(NOON, Array<EventType>(15).fill('hot_topic'));
        await notifier.sendNotices(NOON);
        await addBoxes(later(10), Array<EventType>(8).fill('hot_topic'), 'Late & last');
        await notifier.sendNotices(later(10));
        expect(sent).toHaveLength(20);

        sent = [];
        await notifier.sendDigests(later(-2, EVENING));
        expect(sent).toEqual([]);
        await notifier.sendDigests(EVENING);
        await notifier.sendDigests(EVENING);
        await notifier.sendDigests(later(5, EVENING));
        expect(sent).toHaveLength(1);
        expect(sent[0]!.text.match(/Late &amp; last/g)).toHaveLength(3);

        // A new day, a new limit.
        sent = [];
        await addBoxes(later(24 * 60), ['hot_topic']);
        await notifier.sendNotices(later(24 * 60));
        expect(sent).toHaveLength(1);
        await notifier.sendDigests(later(24 * 60, EVENING));
        expect(sent[1]!.text).toContain('Nothing new since the last message.');
    });

    test('the evening list counts edits and the warehouse, and changes nothing in the factory', async () => {
        const id = await addPlayer('1', { kind: 'type', type: 'edit' });
        await addPlayer('2', HOT, { timezone: 'Asia/Tokyo' });
        await addBoxes(later(1), Array<EventType>(30).fill('edit'));
        const read = () => prisma.factory.findMany({ where: { userId: id }, include: { stacks: true, lines: true } });
        const before = await read();
        await notifier.sendDigests(EVENING);
        expect(sent).toHaveLength(1);
        expect(sent[0]!.text).toContain('Small edits: 30');
        // 12 at the start, and the arm takes 3 of the 30.
        expect(sent[0]!.text).toMatch(/Warehouse: 15\/100\./);
        expect(await read()).toEqual(before);
    });

    test('a blocked bot turns the messages off', async () => {
        const id = await addPlayer('1', HOT);
        await addPlayer('2', HOT);
        await addBoxes(NOON, ['hot_topic', 'hot_topic']);
        answer = (chat) =>
            chat === '1'
                ? Response.json({ ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' }, { status: 403 })
                : Response.json({ ok: true });
        await notifier.sendNotices(NOON);
        expect(titles()).toEqual(['2 <b>Hot topic</b>', '2 <b>Hot topic</b>']);
        expect((await prisma.identity.findFirstOrThrow({ where: { userId: id } })).canMessage).toBe(false);
        answer = () => Response.json({ ok: true });
        await notifier.sendNotices(later(0.2));
        await notifier.sendDigests(EVENING);
        expect(sent.filter(({ chat_id }) => chat_id === '1')).toEqual([]);
    });

    test('when Telegram asks to wait, nothing is lost and nothing is sent twice', async () => {
        await addPlayer('1', HOT);
        await addBoxes(NOON, ['hot_topic', 'hot_topic']);
        let calls = 0;
        answer = () =>
            ++calls === 2
                ? Response.json({ ok: false, error_code: 429, parameters: { retry_after: 20 } }, { status: 429 })
                : Response.json({ ok: true });
        await notifier.sendNotices(NOON);
        await notifier.sendNotices(later(0.2));
        expect([calls, sent.length]).toEqual([2, 1]);
        await notifier.sendNotices(later(0.5));
        expect(sent).toHaveLength(2);
    });

    test('the bot says hello once, and again after it was blocked and connected anew', async () => {
        const id = await addPlayer('1', HOT, { hasNotifier: false });
        const wait = Response.json({ ok: false, error_code: 429, parameters: { retry_after: 20 } }, { status: 429 });
        answer = () => wait;
        await notifier.sendWelcomes(NOON);
        answer = () => Response.json({ ok: true });
        await notifier.sendWelcomes(later(0.2));
        expect(sent).toEqual([]);
        await Promise.all([notifier.sendWelcomes(later(0.5)), notifier.sendWelcomes(later(0.5))]);
        await notifier.sendWelcomes(later(1));
        expect(titles()).toEqual(['1 <b>Hi! Telegram is connected to your factory.</b>']);

        await store.turnOff(id);
        await notifier.sendWelcomes(later(2));
        expect(sent).toHaveLength(1);
        await prisma.identity.updateMany({ where: { userId: id }, data: { canMessage: true } });
        await notifier.sendWelcomes(later(3));
        expect(sent).toHaveLength(2);
    });

    test('/start is answered once per chat, in the language of the player', async () => {
        const id = await addPlayer('1', HOT);
        await prisma.user.update({ where: { id }, data: { locale: 'uk' } });
        const message = (chat: number, text: string, language_code = 'en', type = 'private') => ({
            chat: { id: chat, type },
            text,
            from: { id: chat, language_code },
        });
        updates = [
            { update_id: 7, message: message(1, '/start') },
            { update_id: 8, message: message(1, '/start again') },
            { update_id: 9, message: message(2, '/start', 'uk') },
            { update_id: 10, message: message(3, '/start', 'de') },
            { update_id: 11, message: message(4, 'hello') },
            { update_id: 12, message: message(5, '/start', 'en', 'group') },
            { update_id: 13, message: { chat: { id: 6, type: 'private' }, photo: [] } },
        ];
        const replies = new StartReplies(store, new TelegramBot(TOKEN, server.url.href.slice(0, -1)), 'https://game.example', {
            waitSeconds: 0,
            retryMs: 1,
        });
        replies.start();
        while (offsets.length < 3) await Bun.sleep(5);
        await replies.stop();
        expect(titles()).toEqual([
            '1 <b>Привіт! Telegram підключено до твого заводу.</b>',
            '2 <b>Привіт! Це бот гри Breaking Belt.</b>',
            '3 <b>Hi! I am the bot of the game Breaking Belt.</b>',
        ]);
        expect(offsets.slice(0, 3)).toEqual([0, 14, 14]);
    });

    test('a guest who opened another factory is deleted after the promised time', async () => {
        const id = await addPlayer('1', HOT);
        await prisma.user.update({ where: { id }, data: { isGuest: true, lastSeenAt: NOON, deleteAfter: later(1) } });
        expect((await world.deleteOld(NOON)).guests).toBe(0);
        expect((await world.deleteOld(later(2))).guests).toBe(1);
        expect(await prisma.identity.count()).toBe(0);
    });
});
