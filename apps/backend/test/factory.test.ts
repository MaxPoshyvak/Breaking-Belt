import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SLOT_MS, slotStart, TRUCK } from '@my-app/engine';
import {
    CLIENT_IP_HEADER,
    SERVER_SECRET_HEADER,
    type AuthTokens,
    type BeltMinuteBox,
    type EventType,
    type FactoryView,
    type SaleRequest,
} from '@my-app/types';
import type { PrismaService } from '../src/modules/prisma/prisma.service';
import { databaseUrl, redisUrl, startApi, testEnv } from './start-api';

const MINUTE_MS = 60_000;
interface Answer<T> {
    status: number;
    data: T;
    code?: string;
}

describe.skipIf(!databaseUrl || !redisUrl)('factory', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    let api: string;

    beforeAll(async () => {
        ({ app, url: api, prisma } = await startApi());
    });
    beforeEach(async () => {
        await prisma.$executeRaw`TRUNCATE "Event", "BeltMinute", "User", "TypePrice" RESTART IDENTITY CASCADE`;
    });
    afterAll(() => app.close());

    const send = async <T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
        const response = await fetch(`${api}/${path}`, {
            method,
            headers: { 'Content-Type': 'application/json', ...headers },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const json = (await response.json()) as { data: T; code?: string };
        return { status: response.status, data: json.data, code: json.code } as Answer<T>;
    };

    let visitor = 0;
    /** Every guest comes from an address of their own, as the game server reports it. */
    const signIn = async (openedAt = Date.now()) => {
        const { data } = await send<AuthTokens>(
            'POST',
            'auth/guest',
            { openedAt },
            { [CLIENT_IP_HEADER]: `test-${visitor++}`, [SERVER_SECRET_HEADER]: testEnv.SERVER_SECRET },
        );
        const act = (method: string, path: string, body?: unknown, key: string = randomUUID()) =>
            send<FactoryView>(method, `factory${path}`, body, {
                Authorization: `Bearer ${data.accessToken}`,
                'Idempotency-Key': key,
            });
        return { tokens: data, act, sell: (sale: SaleRequest, key?: string) => act('POST', '/sales', sale, key) };
    };

    /** Puts boxes on the belt, the last one a moment ago. */
    const fillBelt = async (types: EventType[], title = (index: number) => `box ${index}`) => {
        const last = slotStart(Date.now());
        const events = await prisma.event.createManyAndReturn({
            data: types.map((type, index) => ({
                type,
                source: 'enwiki',
                title: title(index),
                url: 'https://en.wikipedia.org/wiki/Kyiv',
                occurredAt: new Date(),
                meta: {},
            })),
        });
        const minutes = new Map<number, BeltMinuteBox[]>();
        events.forEach(({ id }, index) => {
            const at = last - (types.length - 1 - index) * SLOT_MS;
            const minute = Math.floor(at / MINUTE_MS) * MINUTE_MS;
            const boxes = minutes.get(minute) ?? [];
            minutes.set(minute, [...boxes, [(at - minute) / SLOT_MS, types[index]!, id]]);
        });
        await prisma.beltMinute.createMany({
            data: [...minutes].map(([minute, boxes]) => ({ minute: new Date(minute), boxes })),
        });
    };

    const setMoney = (moneyCents: number) => prisma.factory.updateMany({ data: { moneyCents } });
    const countOf = ({ factory }: FactoryView) => factory.stacks.reduce((sum, { count }) => sum + count, 0);

    test('a guest gets the starter factory and sells it for $42', async () => {
        const { act, sell } = await signIn();
        expect((await act('GET', '')).data.factory).toMatchObject({
            moneyCents: 0,
            lines: [{ position: 1, armLevel: 1, filterLevel: 1, filter: { kind: 'source', source: 'wikipedia' } }],
            safe: [],
        });
        const { status, data } = await sell({ via: 'truck', stacks: 'best' });
        expect(status).toBe(200);
        expect(data.factory).toMatchObject({ moneyCents: 4200, stacks: [] });
        expect((await act('GET', '')).data.factory.moneyCents).toBe(4200);
    });

    test('boxes caught since the page was opened are kept, but not from before 30 minutes ago', async () => {
        await fillBelt(Array.from({ length: 1800 }, () => 'edit'));
        const caught = async (minutes: number) => {
            const { act } = await signIn(Date.now() - minutes * MINUTE_MS);
            return countOf((await act('GET', '')).data) - 12;
        };
        const [none, ten, tooMany, future] = [await caught(0), await caught(10), await caught(50), await caught(-60)];
        expect([none, future]).toEqual([0, 0]);
        expect(Math.abs(ten! - 50)).toBeLessThanOrEqual(1);
        expect(tooMany).toBe(88); // 100 places, 12 were taken.
        expect((await prisma.factory.findMany()).every(({ settledAt }) => settledAt.getTime() <= Date.now())).toBe(true);
    });

    test('two parallel sales of the same stock sell it once', async () => {
        const { sell } = await signIn();
        const sale: SaleRequest = { via: 'black_market', stacks: [{ type: 'edit', packed: false, count: 8 }] };
        const answers = await Promise.all([sell(sale), sell(sale), sell(sale)]);
        expect(answers.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
        expect(answers.filter(({ status }) => status === 409).map(({ code }) => code)).toEqual(
            Array(2).fill('NOT_ENOUGH_STOCK'),
        );
        const factory = await prisma.factory.findFirstOrThrow();
        expect(Number(factory.moneyCents)).toBe(8 * 140);
    });

    test('a repeated key gives the first answer and changes nothing', async () => {
        const { sell } = await signIn();
        const sale: SaleRequest = { via: 'black_market', stacks: [{ type: 'edit', packed: false, count: 1 }] };
        const key = randomUUID();
        const [first, second] = await Promise.all([sell(sale, key), sell(sale, key)]);
        const third = await sell(sale, key);
        expect(second).toEqual(first!);
        expect(third).toEqual(first!);
        expect(first!.data.factory.moneyCents).toBe(140);
        expect((await sell(sale)).data.factory.moneyCents).toBe(280);
    });

    test('a sale by truck sends it away', async () => {
        const { sell } = await signIn();
        const one: SaleRequest = { via: 'truck', stacks: [{ type: 'edit', packed: false, count: 1 }] };
        const { data } = await sell(one);
        const back = data.factory.truckReadyAt - Date.now();
        expect(Math.abs(back - TRUCK.returnMinutes * MINUTE_MS)).toBeLessThan(5000);
        expect(await sell(one)).toMatchObject({ status: 409, code: 'TRUCK_AWAY' });
    });

    test('prices come from the server, and are public', async () => {
        const day = new Date('2026-12-20');
        await prisma.typePrice.createMany({
            data: [
                { type: 'edit', day, multiplier: 1000 },
                { type: 'edit', day: new Date('2026-12-21'), multiplier: 1500 },
            ],
        });
        const prices = await send<{ multipliers: Record<string, number> }>('GET', 'prices');
        expect(prices.data.multipliers).toMatchObject({ edit: 1500, big_edit: 1000 });
        const { sell } = await signIn();
        const sale = { via: 'truck', stacks: [{ type: 'edit', packed: false, count: 1 }], price: 999 } as SaleRequest;
        expect((await sell(sale)).data.factory.moneyCents).toBe(300);
    });

    test('upgrades, lines, filters and machines', async () => {
        const { act } = await signIn();
        const poor = await act('POST', '/upgrades', { kind: 'arm', line: 1 });
        expect(poor).toMatchObject({ status: 409, code: 'NOT_ENOUGH_MONEY' });
        await setMoney(10_000_000);

        await act('POST', '/upgrades', { kind: 'arm', line: 1 });
        await act('POST', '/upgrades', { kind: 'warehouse' });
        await act('POST', '/lines');
        const filter = { kind: 'type', type: 'hot_topic' };
        expect(await act('PATCH', '/lines/2/filter', { filter })).toMatchObject({ code: 'FILTER_LEVEL_TOO_LOW' });
        await act('POST', '/upgrades', { kind: 'filter', line: 2 });
        await act('PATCH', '/lines/2/filter', { filter });
        await act('POST', '/machines', { kind: 'packer', line: 2, slot: 1 });
        const { data } = await act('PATCH', '/machines', { from: { line: 2, slot: 1 }, to: { line: 2, slot: 3 } });
        expect(data.factory).toMatchObject({
            moneyCents: 10_000_000 - 6_000 - 12_000 - 40_000 - 15_000 - 100_000,
            warehouseLevel: 2,
            lines: [
                { position: 1, armLevel: 2 },
                { position: 2, filterLevel: 2, filter },
            ],
            machines: [{ kind: 'packer', line: 2, slot: 3 }],
        });
        expect((await act('GET', '')).data.factory).toMatchObject({ ...data.factory, settledAt: expect.any(Number) });
        expect(await act('PATCH', '/lines/3/filter', { filter })).toMatchObject({ status: 404, code: 'LINE_NOT_FOUND' });
    });

    test('keywords pick boxes by title', async () => {
        const { act } = await signIn();
        const filter = { kind: 'custom', types: ['edit'], keywords: ['київ'] };
        await prisma.line.updateMany({ data: { filterLevel: 3 } });
        await act('PATCH', '/lines/1/filter', { filter });
        await prisma.factory.updateMany({ data: { settledAt: new Date(Date.now() - 10 * MINUTE_MS) } });
        await prisma.line.updateMany({ data: { armReadyAt: new Date(0) } });
        await fillBelt(Array.from({ length: 200 }, () => 'edit'), (index) => (index === 50 ? 'Метро КИЄВА, Київ' : 'x'));
        expect(countOf((await act('GET', '')).data)).toBe(13);
    });

    test('a rare box waits in the safe with its title and is sold from there', async () => {
        const { act, sell } = await signIn();
        await prisma.line.updateMany({ data: { filter: { kind: 'source', source: 'ai' } } });
        await prisma.factory.updateMany({ data: { settledAt: new Date(Date.now() - 2 * MINUTE_MS) } });
        await fillBelt(['ai_release', ...Array.from({ length: 20 }, () => 'edit' as const)], () => 'Claude');
        const { data } = await act('GET', '');
        expect(data.factory.safe).toMatchObject([{ eventId: 1, type: 'ai_release' }]);
        await prisma.event.deleteMany();
        expect((await act('GET', '')).data.safeDetails).toEqual([
            { eventId: 1, title: 'Claude', url: 'https://en.wikipedia.org/wiki/Kyiv' },
        ]);
        const sold = await sell({ via: 'truck', stacks: [], safeEventIds: [1] });
        expect(sold.data).toMatchObject({ factory: { moneyCents: 50_000, safe: [] }, safeDetails: [] });
        expect(await prisma.safeItem.count()).toBe(0);
    });

    test('only valid tokens and keys get in', async () => {
        const { tokens, act } = await signIn();
        const read = (token: string) => send('GET', 'factory', undefined, { Authorization: `Bearer ${token}` });
        expect(await read('nonsense')).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
        expect(await read(tokens.refreshToken)).toMatchObject({ status: 401 });
        expect((await read(tokens.accessToken)).status).toBe(200);
        expect(await act('POST', '/lines', undefined, 'not-a-uuid')).toMatchObject({ status: 400 });

        const refreshed = await send<AuthTokens>('POST', 'auth/refresh', { refreshToken: tokens.refreshToken });
        expect(refreshed).toMatchObject({ status: 200, data: { userId: tokens.userId } });
        expect((await send('POST', 'auth/refresh', { refreshToken: tokens.accessToken })).status).toBe(401);
        await prisma.user.updateMany({ data: { tokenVersion: { increment: 1 } } });
        expect((await send('POST', 'auth/refresh', { refreshToken: tokens.refreshToken })).status).toBe(401);
    });

    test('one address can not make guests without end', async () => {
        const guest = (secret: string) =>
            send('POST', 'auth/guest', { openedAt: Date.now() }, { [CLIENT_IP_HEADER]: 'same', [SERVER_SECRET_HEADER]: secret });
        const statuses = [];
        for (let i = 0; i < 21; i++) statuses.push((await guest(testEnv.SERVER_SECRET)).status);
        expect(statuses.filter((status) => status === 201)).toHaveLength(20);
        expect(await guest(testEnv.SERVER_SECRET)).toMatchObject({ status: 429, code: 'RATE_LIMITED' });
        // Without the secret the header is ignored, and the real address counts.
        expect((await guest('wrong')).status).toBe(201);
    });
});
