import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { BASE_MULTIPLIERS, COMBINER, HISTORY_DAYS, LINE_BELT, MACHINE_FILTER, REFUND_PERCENT, SCANNER, settle, SLOT_MS, SLOT_SECONDS, slotTime, slotStart, stackValue, totalValue, TRUCK, type SettleBox } from '@my-app/engine';
import {
    CLIENT_IP_HEADER,
    SERVER_SECRET_HEADER,
    type AuthTokens,
    type BeltMinuteBox,
    type Combiner,
    type CombinerSettings,
    type EventType,
    type FactoryView,
    type Museum,
    type PublicMuseum,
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
            data: [...minutes].map(([minute, boxes]) => ({ minute: new Date(minute), slotSeconds: SLOT_SECONDS, boxes })),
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
        // One box may pass the arm while the request is on its way.
        expect(Math.max(none, future)).toBeLessThanOrEqual(1);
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

    test('three parallel deliveries of one order pay once', async () => {
        const { act } = await signIn();
        await setMoney(1_000_000);
        await act('POST', '/lines');
        const [order] = (await act('GET', '')).data.factory.orders.open;
        const { id: factoryId } = await prisma.factory.findFirstOrThrow();
        const goods = order!.items.map(({ type, packed, count }) => ({ type, packed, count, scanned: false }));
        await prisma.stack.deleteMany();
        await prisma.stack.createMany({ data: goods.map((stack) => ({ ...stack, count: stack.count * 3, factoryId })) });
        await setMoney(0);

        const key = randomUUID();
        const path = `/orders/${order!.id}/delivery`;
        const answers = await Promise.all([act('POST', path, undefined, key), act('POST', path), act('POST', path)]);
        expect(answers.map(({ status }) => status).sort()).toEqual([200, 404, 404]);
        expect(answers.filter(({ code }) => code === 'ORDER_NOT_FOUND')).toHaveLength(2);
        const paid = totalValue(goods, BASE_MULTIPLIERS, 'usual');
        const { factory } = (await act('GET', '')).data;
        expect(factory.moneyCents).toBe(paid);
        expect(factory.truckReadyAt).toBeLessThanOrEqual(factory.settledAt);
        expect(factory.orders).toMatchObject({ open: [], made: 1 });
    });

    test('a repeated delivery with the same key pays once, and a refused order is gone', async () => {
        const { act } = await signIn();
        await setMoney(1_000_000);
        await act('POST', '/lines');
        const { id: factoryId } = await prisma.factory.findFirstOrThrow();
        const { id, items } = (await act('GET', '')).data.factory.orders.open[0]!;
        expect((await act('POST', `/orders/${id}/delivery`)).code).toBe('NOT_ENOUGH_STOCK');
        await prisma.stack.deleteMany();
        await prisma.stack.createMany({ data: items.map(({ type, packed, count }) => ({ type, packed, count, factoryId })) });
        const key = randomUUID();
        const [first, second] = [await act('POST', `/orders/${id}/delivery`, undefined, key), await act('POST', `/orders/${id}/delivery`, undefined, key)];
        expect([first.status, second.status]).toEqual([200, 200]);
        expect(second.data.factory.moneyCents).toBe(first.data.factory.moneyCents);

        // The next one comes half an hour later.
        await prisma.factory.updateMany({ data: { orders: { ...first.data.factory.orders, nextAt: Date.now() - 1 } } });
        const next = (await act('GET', '')).data.factory.orders.open[0]!;
        expect(next.id).toBe(id + 1);
        const refused = await act('DELETE', `/orders/${next.id}`);
        expect(refused.data.factory.orders.open).toEqual([]);
        expect((await act('DELETE', `/orders/${next.id}`)).status).toBe(404);
        expect((await act('DELETE', '/orders/first')).status).toBe(400);
    });

    test('a factory from before the orders gets its first one', async () => {
        const { act } = await signIn();
        await setMoney(1_000_000);
        await act('POST', '/lines');
        await prisma.$executeRaw`UPDATE "Factory" SET "orders" = NULL`;
        expect((await act('GET', '')).data.factory.orders.open).toHaveLength(1);
    });

    test('two tabs can not send the same truck twice', async () => {
        const { act, sell } = await signIn();
        const answers = await Promise.all([1, 2, 3].map(() => sell({ via: 'truck', stacks: 'best' })));
        expect(answers.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
        // The slower tabs learn why, and then read the same state as the first one.
        expect(answers.filter(({ code }) => code === 'TRUCK_AWAY' || code === 'NOTHING_TO_SELL')).toHaveLength(2);
        const first = answers.find(({ status }) => status === 200)!.data.factory;
        const { factory } = (await act('GET', '')).data;
        expect(factory).toMatchObject({ moneyCents: 4200, stacks: [], truckReadyAt: first.truckReadyAt });
    });

    test('a sale by truck and one on the black market can not share boxes', async () => {
        const { sell } = await signIn();
        const stacks = [{ type: 'edit' as const, packed: false, count: 5 }];
        const answers = await Promise.all([sell({ via: 'truck', stacks }), sell({ via: 'black_market', stacks })]);
        expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect(answers.find(({ status }) => status === 409)!.code).toBe('NOT_ENOUGH_STOCK');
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

    test('a combiner and a scanner remember what is in them', async () => {
        const { act } = await signIn();
        await setMoney(100_000_000);
        await act('POST', '/lines');
        await prisma.line.updateMany({ data: { filterLevel: 2, armLevel: 5 } });
        await act('PATCH', '/lines/1/filter', { filter: { kind: 'type', type: 'edit' } });
        await act('PATCH', '/lines/2/filter', { filter: { kind: 'type', type: 'new_article' } });
        const settings = { recipe: 'checked_article', isFlipped: false, isOutputUp: false };
        const place = { line: 1, slot: 1 };
        expect(await act('POST', '/machines', { kind: 'combiner', ...place })).toMatchObject({ status: 400 });
        const below = await act('POST', '/machines', { kind: 'combiner', line: 2, slot: 1, ...settings });
        expect(below).toMatchObject({ status: 409, code: 'NO_LINE_BELOW' });
        await act('POST', '/machines', { kind: 'combiner', ...place, ...settings });
        const bought = await act('POST', '/machines', { kind: 'scanner', line: 2, slot: 2 });
        expect(bought.data.factory).toMatchObject({
            moneyCents: 100_000_000 - 40_000 - COMBINER.costs[0] - SCANNER.costs[0],
            machines: [
                { kind: 'combiner', ...place, ...settings, trays: [0, 0] },
                { kind: 'scanner', line: 2, slot: 2 },
            ],
        });

        await leaveFor(5 * MINUTE_MS);
        await fillBelt(Array.from({ length: 200 }, (_, index) => (index % 4 === 0 ? 'new_article' : 'edit')));
        const { factory } = (await act('GET', '')).data;
        // Articles that the combiner has no room for ride on through the scanner too.
        for (const type of ['checked_article', 'new_article'])
            expect(factory.stacks.find((stack) => stack.type === type && stack.scanned)!.count).toBeGreaterThan(2);
        expect(factory.machines[1]).toMatchObject({ readyAt: expect.any(Number) });
        const [{ trays }] = factory.machines as [Combiner];
        expect(trays[0] + trays[1]).toBeGreaterThan(0);
        expect((await act('GET', '')).data.factory.machines).toEqual(factory.machines);

        // Another recipe: what was in the trays goes to the warehouse.
        const next: CombinerSettings = { recipe: 'digest', isFlipped: true, isOutputUp: true };
        expect(await act('PATCH', '/combiners', { place: { line: 2, slot: 2 }, settings: next })).toMatchObject({ status: 404 });
        const changed = (await act('PATCH', '/combiners', { place, settings: next })).data;
        expect(changed.factory.machines[0]).toEqual({ kind: 'combiner', ...place, ...next, trays: [0, 0] });
        expect(countOf(changed)).toBe(countOf({ ...changed, factory }) + trays[0] + trays[1]);

        expect(await act('DELETE', '/machines/1/x')).toMatchObject({ status: 400 });
        const removed = (await act('DELETE', '/machines/2/2')).data;
        expect(removed.factory.moneyCents).toBe(changed.factory.moneyCents + (SCANNER.costs[0] * REFUND_PERCENT) / 100);
        expect(removed.factory.machines).toEqual(changed.factory.machines.slice(0, 1));
        expect(await act('DELETE', '/machines/2/2')).toMatchObject({ status: 404, code: 'MACHINE_NOT_FOUND' });
    });

    test('a scanner gets its own speed and filter, and an old one has none', async () => {
        const { act } = await signIn();
        await setMoney(100_000_000);
        const place = { line: 1, slot: 1 };
        await act('POST', '/machines', { kind: 'scanner', ...place });
        await prisma.lineMachine.updateMany({ data: { state: { readyAt: 0 } } });
        expect((await act('GET', '')).data.factory.machines).toEqual([{ kind: 'scanner', ...place, readyAt: 0, speedLevel: 1 }]);

        const filter = { mode: 'only', types: ['digest', 'hot_topic'] };
        const set = (body: unknown) => act('PATCH', '/machines/filter', { place, filter: body });
        expect(await set(filter)).toMatchObject({ status: 409, code: 'NO_MACHINE_FILTER' });
        await act('POST', '/upgrades', { kind: 'machineFilter', ...place });
        await act('POST', '/upgrades', { kind: 'scannerSpeed', ...place });
        expect(await set({ mode: 'only', types: [] })).toMatchObject({ status: 400 });
        expect(await set({ mode: 'only', types: ['digest', 'digest'] })).toMatchObject({ status: 400 });
        const { factory } = (await set(filter)).data;
        expect(factory.machines).toEqual([{ kind: 'scanner', ...place, readyAt: 0, speedLevel: 2, filter }] as typeof factory.machines);
        expect(factory.moneyCents).toBe(100_000_000 - SCANNER.costs[0] - SCANNER.speedCosts[0] - MACHINE_FILTER.cost);
        expect((await act('GET', '')).data.factory.machines).toEqual(factory.machines);
        expect(await act('POST', '/upgrades', { kind: 'machineFilter', ...place })).toMatchObject({ status: 409, code: 'MAX_LEVEL' });
    });

    test('a shelf of a packer is emptied into the warehouse, once for a repeated click', async () => {
        const { act } = await signIn();
        await setMoney(100_000_000);
        await act('POST', '/upgrades', { kind: 'filter', line: 1 });
        const place = { line: 1, slot: 3 };
        await act('POST', '/machines', { kind: 'packer', ...place });
        await prisma.line.updateMany({ data: { packBuffer: { digest: 4, 'digest:scanned': 2 } } });
        const key = crypto.randomUUID();
        const empty = () => act('PATCH', '/machines/shelf', { place, goods: 'digest' }, key);
        const { factory } = (await empty()).data;
        expect(factory.lines[0]!.packBuffer).toMatchObject({ 'digest:scanned': 2 });
        expect(factory.lines[0]!.packBuffer.digest).toBeUndefined();
        expect(factory.stacks).toContainEqual({ type: 'digest', scanned: false, packed: false, count: 4 });
        expect((await empty()).data.factory.stacks).toEqual(factory.stacks);
        expect(await act('PATCH', '/machines/shelf', { place, goods: 'nothing' })).toMatchObject({ status: 400 });
    });

    test('a part is put into a combiner by hand, once for a repeated click', async () => {
        const { act } = await signIn();
        await setMoney(100_000_000);
        await act('POST', '/lines');
        const place = { line: 1, slot: 1 };
        await act('POST', '/machines', { kind: 'combiner', ...place, recipe: 'digest', isFlipped: false, isOutputUp: false });
        const edits = (factory: FactoryView['factory']) => factory.stacks.find(({ type }) => type === 'edit')?.count ?? 0;
        const before = edits((await act('GET', '')).data.factory);
        const key = randomUUID();
        const feed = () => act('POST', '/combiners/parts', { place, part: 0 }, key);
        const { factory } = (await feed()).data;
        expect(factory.machines[0]).toMatchObject({ trays: [1, 0] });
        expect(edits(factory)).toBe(before - 1);
        expect(edits((await feed()).data.factory)).toBe(before - 1);
        expect(await act('POST', '/combiners/parts', { place, part: 2 })).toMatchObject({ status: 400 });
    });

    test('a tray and a shelf trade with the warehouse in both directions', async () => {
        const { act } = await signIn();
        await setMoney(100_000_000);
        await act('POST', '/lines');
        await act('POST', '/upgrades', { kind: 'filter', line: 1 });
        const place = { line: 1, slot: 1 };
        await act('POST', '/machines', { kind: 'combiner', ...place, recipe: 'digest', isFlipped: false, isOutputUp: false });
        await act('POST', '/combiners/parts', { place, part: 0 });
        const back = (await act('PATCH', '/combiners/parts', { place, part: 0 })).data.factory;
        expect(back.machines[0]).toMatchObject({ trays: [0, 0] });

        const packer = { line: 1, slot: 3 };
        await act('POST', '/machines', { kind: 'packer', ...packer });
        await prisma.line.updateMany({ where: { position: 1 }, data: { packBuffer: { edit: 1 } } });
        const added = (await act('POST', '/machines/shelf', { place: packer, goods: 'edit' })).data.factory;
        expect(added.lines[0]!.packBuffer).toMatchObject({ edit: 2 });
    });

    test('a combiner that was saved with the old switch for surplus still works', async () => {
        const { act } = await signIn();
        await setMoney(100_000_000);
        await act('POST', '/lines');
        const settings: CombinerSettings = { recipe: 'digest', isFlipped: false, isOutputUp: false };
        await act('POST', '/machines', { kind: 'combiner', line: 1, slot: 1, ...settings });
        await prisma.lineMachine.updateMany({ data: { state: { ...settings, leavesSurplus: true, trays: [10, 0] } } });
        const { data } = await act('GET', '');
        expect(data.factory.machines).toEqual([{ kind: 'combiner', line: 1, slot: 1, ...settings, trays: [10, 0] }]);
        // An old page still sends the switch.
        const old = { place: { line: 1, slot: 1 }, settings: { ...settings, isFlipped: true, leavesSurplus: true } };
        expect((await act('PATCH', '/combiners', old)).data.factory.machines[0]).toMatchObject({ isFlipped: true });
    });

    test('the speed of the lines is bought once for all of them', async () => {
        const { act } = await signIn();
        await setMoney(LINE_BELT.costs[0] + 1);
        expect((await act('GET', '')).data.factory.lineBeltLevel).toBe(1);
        const bought = await act('POST', '/upgrades', { kind: 'lineBelt' });
        expect(bought.data.factory).toMatchObject({ lineBeltLevel: 2, moneyCents: 1 });
        expect((await act('GET', '')).data.factory.lineBeltLevel).toBe(2);
        expect(await act('POST', '/upgrades', { kind: 'lineBelt' })).toMatchObject({ status: 409, code: 'NOT_ENOUGH_MONEY' });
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
        await fillBelt(['ai_release', ...Array.from({ length: 40 }, () => 'edit' as const)], () => 'Claude');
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

    describe('museum', () => {
        /** A player with a new model and a rocket that ride by before the first look at the factory. */
        const withRares = async () => {
            const player = await signIn();
            await prisma.line.updateMany({ data: { filter: { kind: 'custom', types: ['ai_news', 'earthquake'], keywords: [] }, filterLevel: 3 } });
            await prisma.factory.updateMany({ data: { settledAt: new Date(Date.now() - 2 * MINUTE_MS) } });
            await fillBelt(['ai_release', 'rocket_launch', ...Array.from({ length: 40 }, () => 'edit' as const)], (index) => ['Claude', 'Falcon 9'][index] ?? 'x');
            const museum = <T = Museum>(method = 'GET', body?: unknown) =>
                send<T>(method, 'museum', body, { Authorization: `Bearer ${player.tokens.accessToken}` });
            return { ...player, museum };
        };
        const idsOf = ({ factory }: FactoryView) => factory.safe.map(({ eventId }) => eventId);

        test('a box goes from the safe to the wall and back, once for each click', async () => {
            const { act, sell, museum } = await withRares();
            const key = randomUUID();
            const first = await act('POST', '/museum/1', undefined, key);
            expect([first.status, idsOf(first.data)]).toEqual([200, [2]]);
            expect((await act('POST', '/museum/1', undefined, key)).data).toEqual(first.data);
            expect(await act('POST', '/museum/1')).toMatchObject({ status: 409, code: 'NOT_IN_SAFE' });
            // The event itself is deleted after a week.
            await prisma.event.deleteMany();
            expect((await museum()).data).toMatchObject({
                key: null,
                pictures: [{ eventId: 1, type: 'ai_release', title: 'Claude', url: 'https://en.wikipedia.org/wiki/Kyiv' }],
            });
            expect(await sell({ via: 'truck', stacks: [], safeEventIds: [1] })).toMatchObject({ code: 'NOT_ENOUGH_STOCK' });

            const back = await act('DELETE', '/museum/1');
            expect(idsOf(back.data)).toEqual([1, 2]);
            expect(back.data.safeDetails[0]).toEqual({ eventId: 1, title: 'Claude', url: 'https://en.wikipedia.org/wiki/Kyiv' });
            expect(await act('DELETE', '/museum/1')).toMatchObject({ status: 404, code: 'NOT_IN_MUSEUM' });
            expect((await sell({ via: 'truck', stacks: [], safeEventIds: [1] })).data.factory.moneyCents).toBe(50_000);
        });

        test('a parallel sale and hanging of one box: only one of them happens', async () => {
            const { act, sell, museum } = await withRares();
            await act('GET', '');
            const answers = await Promise.all([sell({ via: 'black_market', stacks: [], safeEventIds: [1] }), act('POST', '/museum/1')]);
            expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
            const isSold = answers[0].status === 200;
            expect((await museum()).data.pictures).toHaveLength(isSold ? 0 : 1);
            expect((await act('GET', '')).data.factory.moneyCents).toBe(isSold ? 35_000 : 0);
        });

        test('a picture stays on the wall while the safe is full', async () => {
            const { act, museum } = await withRares();
            await act('POST', '/museum/1');
            const { id: factoryId } = await prisma.factory.findFirstOrThrow();
            await prisma.safeItem.createMany({
                data: [7, 8].map((eventId) => ({ factoryId, eventId, type: 'ai_release', title: 'x', url: 'https://openai.com/', caughtAt: new Date() })),
            });
            expect(await act('DELETE', '/museum/1')).toMatchObject({ status: 409, code: 'SAFE_FULL' });
            expect((await museum()).data.pictures).toHaveLength(1);
        });

        test('nobody touches the museum of another player', async () => {
            const { act } = await withRares();
            await act('POST', '/museum/1');
            const stranger = await signIn();
            expect(await stranger.act('DELETE', '/museum/1')).toMatchObject({ status: 404, code: 'NOT_IN_MUSEUM' });
            expect(await stranger.act('POST', '/museum/2')).toMatchObject({ status: 409, code: 'NOT_IN_SAFE' });
        });

        test('the public page: only for accounts, says nothing about the player, and its address dies when it is turned off', async () => {
            const { act, museum, tokens } = await withRares();
            await act('POST', '/museum/2');
            expect(await museum('PATCH', { isPublic: true })).toMatchObject({ status: 403, code: 'ACCOUNT_NEEDED' });
            await prisma.user.updateMany({ data: { isGuest: false } });
            const { key } = (await museum('PATCH', { isPublic: true })).data;
            expect((await museum('PATCH', { isPublic: true })).data.key).toBe(key);

            const page = await send<PublicMuseum>('GET', `museums/${key}`);
            expect(page.data).toEqual({
                pictures: [{ type: 'rocket_launch', title: 'Falcon 9', url: 'https://en.wikipedia.org/wiki/Kyiv', caughtAt: expect.any(Number) }],
            });
            const { id } = await prisma.factory.findFirstOrThrow();
            for (const secret of [tokens.userId, id]) expect(JSON.stringify(page)).not.toContain(secret);

            expect((await museum('PATCH', { isPublic: false })).data.key).toBeNull();
            expect(await send('GET', `museums/${key}`)).toMatchObject({ status: 404, code: 'MUSEUM_NOT_FOUND' });
            expect((await museum('PATCH', { isPublic: true })).data.key).not.toBe(key);
            expect(await send('GET', 'museums/nothing')).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
        });
    });

    const leaveFor = async (ms: number) => {
        const at = new Date(Date.now() - ms);
        await prisma.factory.updateMany({ data: { settledAt: at } });
        await prisma.line.updateMany({ data: { armReadyAt: at } });
        await prisma.user.updateMany({ data: { lastSeenAt: at } });
    };

    test('a long absence gives the same as one plain calculation, and missing minutes give nothing', async () => {
        const { act } = await signIn();
        await setMoney(10_000_000);
        for (const path of ['/lines', '/lines']) await act('POST', path);
        await prisma.factory.updateMany({ data: { warehouseLevel: 4 } });
        await prisma.line.updateMany({ data: { filterLevel: 3 } });
        await act('PATCH', '/lines/1/filter', { filter: { kind: 'type', type: 'edit' } });
        await act('PATCH', '/lines/2/filter', { filter: { kind: 'source', source: 'ai' } });
        const filter = { kind: 'custom', types: ['big_edit', 'edit'], keywords: ['7', 'ЇЖАК'] };
        await act('PATCH', '/lines/3/filter', { filter });
        await act('POST', '/machines', { kind: 'packer', line: 1, slot: 1 });
        await leaveFor((HISTORY_DAYS + 1) * 24 * 60 * MINUTE_MS);

        // Every third hour the worker was down. The belt has got twice as fast 2 days ago.
        await prisma.$executeRaw`
            INSERT INTO "Event" ("type", "source", "title", "url", "occurredAt", "meta")
            SELECT CASE WHEN n % 50000 = 0 THEN 'ai_release' WHEN n % 40 = 0 THEN 'ai_news' WHEN n % 4 = 1 THEN 'big_edit' ELSE 'edit' END,
                   'ukwiki', CASE WHEN n % 1000 = 1 THEN 'Їжак' ELSE 'x' || n % 500 END, 'https://uk.wikipedia.org/wiki/x',
                   date_trunc('minute', now()) - (n + GREATEST(0, n - 172800)) * interval '1 second', '{}'
            FROM generate_series(1, 388800) AS n`;
        await prisma.$executeRaw`
            INSERT INTO "BeltMinute" ("minute", "slotSeconds", "boxes")
            SELECT date_trunc('minute', "occurredAt"), seconds,
                   jsonb_agg(jsonb_build_array(extract(second FROM "occurredAt")::int / seconds, "type", "id") ORDER BY "id")
            FROM "Event", LATERAL (SELECT CASE WHEN "id" > 172800 THEN 2 ELSE 1 END AS seconds) AS belt
            WHERE extract(hour FROM "occurredAt")::int % 3 <> 0 GROUP BY 1, 2`;

        const before = (await prisma.factory.findFirstOrThrow({ include: { lines: true } }));
        const { data } = await act('GET', '');
        const boxes = new Map<number, SettleBox>();
        for (const { minute, slotSeconds, boxes: stored } of await prisma.beltMinute.findMany()) {
            for (const [slot, type, eventId] of stored as BeltMinuteBox[]) {
                boxes.set(slotTime({ minute: minute.getTime(), slot }, slotSeconds), { type, eventId });
            }
        }
        const titles = await prisma.event.findMany({ select: { id: true, title: true } });
        const matches = new Set(titles.filter(({ title }) => title.includes('7') || title === 'Їжак').map(({ id }) => id));
        const armReadyAt = before.settledAt.getTime();
        const start = {
            ...data.factory,
            settledAt: armReadyAt,
            takenSlots: [],
            safe: [],
            stacks: [
                { type: 'edit' as const, scanned: false, packed: false, count: 8 },
                { type: 'big_edit' as const, scanned: false, packed: false, count: 2 },
                { type: 'new_article' as const, scanned: false, packed: false, count: 2 },
            ],
            lines: data.factory.lines.map((line) => ({ ...line, armReadyAt, packBuffer: {} })),
        };
        const plain = settle(start, boxes, new Map([[3, matches]]), data.factory.settledAt);
        expect(plain.catches.some(({ line, steps }) => line === 1 && steps.some(({ did }) => did === 'pack'))).toBe(true);
        expect(plain.catches.some(({ line }) => line === 3)).toBe(true);
        expect(plain.catches.every(({ slotAt }) => new Date(slotAt).getUTCHours() % 3 !== 0)).toBe(true);
        expect(data.factory).toEqual(plain.state);
        expect(data.away!.caught).toBe(plain.catches.length);
    }, 60_000);

    test('after a return there is a report, for a few minutes', async () => {
        const { act, sell } = await signIn();
        await prisma.line.updateMany({ data: { filter: { kind: 'source', source: 'ai' } } });
        await fillBelt([...Array.from({ length: 600 }, () => 'ai_news' as const), 'ai_release', ...Array(40).fill('edit')], () => 'Claude');
        expect((await act('GET', '')).data.away).toBeNull();

        await leaveFor(12 * MINUTE_MS);
        const { away, factory } = (await act('GET', '')).data;
        const news = factory.stacks.find(({ type }) => type === 'ai_news')!;
        expect(news.count).toBeGreaterThan(40);
        expect(away).toEqual({
            until: factory.settledAt,
            caught: news.count + 1,
            valueCents: stackValue(news, BASE_MULTIPLIERS, 'truck') + 50_000,
            rare: [{ eventId: 601, type: 'ai_release', title: 'Claude' }],
        });
        // The same one again, in case the first answer was lost.
        expect((await act('GET', '')).data.away).toEqual(away);
        expect((await sell({ via: 'truck', stacks: 'best' })).data.away).toEqual(away);
        await prisma.factory.updateMany({ data: { away: { ...away!, until: away!.until - 6 * MINUTE_MS } } });
        expect((await act('GET', '')).data.away).toBeNull();
    });

    test('a new guest who has watched for a while was not away', async () => {
        await fillBelt(Array.from({ length: 900 }, () => 'edit'));
        const { sell } = await signIn(Date.now() - 20 * MINUTE_MS);
        const { data } = await sell({ via: 'truck', stacks: 'best' });
        expect(data.factory.stacks.length).toBeGreaterThan(0);
        expect(data.away).toBeNull();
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
