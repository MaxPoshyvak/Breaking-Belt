import { describe, expect, test } from 'bun:test';
import { FILTER_TYPES, PRODUCT_TYPES, type EventType, type FactoryState, type LineFilter, type Order, type Stack } from '@my-app/types';
import { ORDERS, PAY_PERCENT } from './balance';
import { buyLine, buyMachine, setCombiner, setFilter } from './build';
import { forecast, forecastSpecial } from './forecast';
import { isProduct } from './machines';
import { deliverOrder, isOrderReady, orderValue, refuseOrder, updateOrders, withoutOrdered } from './orders';
import { BASE_MULTIPLIERS, totalValue } from './prices';
import { pickBest, sell } from './sale';
import { settle } from './settle';
import { createRandom, makeCombiner, makeFactory, makeLine, randomMachines, START } from './testing';
import { countSlots, truckSlots } from './warehouse';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const EVERY = ORDERS.everyMinutes * MINUTE;
const LIFE = ORDERS.lifeHours * HOUR;
const WIKI: LineFilter = { kind: 'source', source: 'wikipedia' };
const only = (type: (typeof FILTER_TYPES)[number]): LineFilter => ({ kind: 'type', type });
const EMPTY = new Map<number, { type: EventType; eventId: number }>();
const plain = (type: Stack['type'], count: number, scanned = false): Stack => ({ type, scanned, packed: false, count });

const twoLines = (extra: Partial<FactoryState> = {}) => makeFactory({ lines: [makeLine(1, WIKI), makeLine(2, WIKI)], ...extra });
const digests = (extra: Partial<FactoryState> = {}) =>
    makeFactory({ lines: [makeLine(1, only('edit')), makeLine(2, only('big_edit'))], machines: [makeCombiner(1, 1, 'digest')], ...extra });
const order = (extra: Partial<Order> = {}): Order => ({
    id: 1,
    kind: 'usual',
    items: [{ type: 'edit', packed: false, count: 10 }],
    createdAt: START,
    expiresAt: START + LIFE,
    ...extra,
});
const withOrders = (open: Order[], stacks: Stack[]) => twoLines({ stacks, orders: { open, nextAt: START + EVERY, made: open.length } });
/** Every order that comes, when each one is refused at once. */
const cameTo = (state: FactoryState, count: number): Order[] =>
    Array.from({ length: count }).reduce<{ state: FactoryState; all: Order[] }>(
        ({ state: now, all }, _, index) => {
            const orders = updateOrders(now, START + index * EVERY);
            return { state: { ...now, orders: { ...orders, open: [] } }, all: [...all, ...orders.open] };
        },
        { state, all: [] },
    ).all;

describe('timetable', () => {
    test('one line gets no orders, and the first one comes right after the second line', () => {
        const one = makeFactory({ lines: [makeLine(1, WIKI)], moneyCents: 1_000_000 });
        const later = settle(one, EMPTY, new Map(), START + 5 * HOUR).state;
        expect(later.orders).toEqual({ open: [], nextAt: 0, made: 0 });
        const { orders } = settle(buyLine(later, later.settledAt), EMPTY, new Map(), later.settledAt + 2_000).state;
        expect(orders.open).toMatchObject([{ id: 1, kind: 'usual', createdAt: later.settledAt }]);
    });

    test('a new one every 30 minutes, at most 3 at once, each for 8 hours', () => {
        const openAt = (time: number) => updateOrders(twoLines(), START + time).open.map(({ id }) => id);
        expect(openAt(EVERY - 1)).toEqual([1]);
        expect(openAt(EVERY)).toEqual([1, 2]);
        expect(openAt(LIFE - 1)).toEqual([1, 2, 3]);
        expect(openAt(LIFE)).toEqual([2, 3, 4]);
    });

    test('after a refusal the next one still comes by the timetable', () => {
        const full = { ...twoLines(), orders: updateOrders(twoLines(), START + 3 * EVERY) };
        const refused = refuseOrder(full, 2);
        expect(refused.moneyCents).toBe(full.moneyCents);
        expect(updateOrders(refused, START + 4 * EVERY - 1).open.map(({ id }) => id)).toEqual([1, 3]);
        expect(updateOrders(refused, START + 4 * EVERY).open.map(({ id }) => id)).toEqual([1, 3, 4]);
    });

    test('in one go and in many steps the orders are the same', () => {
        for (let seed = 1; seed <= 12; seed++) {
            const random = createRandom(seed);
            const lines = Array.from({ length: 2 + (seed % 2) }, (_, index) =>
                makeLine(index + 1, random() < 0.3 ? WIKI : only(FILTER_TYPES[Math.floor(random() * FILTER_TYPES.length)]!), {
                    filterLevel: 2 + (seed % 2),
                }),
            );
            const start = makeFactory({ lines, machines: randomMachines(random, lines.length), truckLevel: 1 + (seed % 4) });
            const end = START + 30 * HOUR;
            let step = start;
            while (step.settledAt < end) step = settle(step, EMPTY, new Map(), Math.min(end, step.settledAt + random() * 3 * HOUR)).state;
            expect(step).toEqual(settle(start, EMPTY, new Map(), end).state);
        }
    });
});

describe('what is ordered', () => {
    test('the forecast is what the factory really makes', () => {
        expect(forecast(digests()).map(({ type }) => type).sort()).toEqual(['big_edit', 'digest']);
        expect(forecast(twoLines()).some(({ type }) => isProduct(type))).toBe(false);
        // Nobody knows when a keyword comes.
        const words: LineFilter = { kind: 'custom', types: ['edit'], keywords: ['kyiv'] };
        const silent = makeFactory({ lines: [makeLine(1, words), makeLine(2, words)] });
        expect(updateOrders(silent, START + 5 * HOUR)).toMatchObject({ open: [], made: 0 });
    });

    test('never more than the truck takes or the factory makes in 20 minutes, and one or two kinds', () => {
        for (const state of [twoLines(), digests({ truckLevel: 3 }), digests({ truckLevel: 4 })]) {
            const made = forecast(state);
            for (const { items, kind } of cameTo(state, 40)) {
                expect([1, 2]).toContain(items.length);
                expect(items.reduce((sum, { count }) => sum + count, 0)).toBeLessThanOrEqual(truckSlots(state));
                if (kind === 'special') continue;
                for (const item of items) {
                    const most = made.find(({ type, packed }) => type === item.type && packed === item.packed)?.count ?? 0;
                    expect(item.count).toBeLessThanOrEqual(most);
                }
            }
        }
    });

    test('with a packer the order is for packs', () => {
        const state = twoLines({ machines: [1, 2].map((line) => ({ kind: 'packer', line, slot: 3 })) });
        expect(cameTo(state, 10).every(({ items }) => items.every(({ packed }) => packed))).toBe(true);
    });

    test('every third one is special, and without a combiner none is', () => {
        expect(cameTo(digests(), 9).map(({ kind }) => kind === 'special')).toEqual([false, false, true, false, false, true, false, false, true]);
        expect(cameTo(twoLines(), 9).every(({ kind }) => kind === 'usual')).toBe(true);
    });

    test('a special product is not made now, but another recipe and filters are enough', () => {
        for (const { items } of cameTo(digests(), 30).filter(({ kind }) => kind === 'special')) {
            expect(items).toHaveLength(1);
            expect(PRODUCT_TYPES.filter((type) => type !== 'digest')).toContain(items[0]!.type as 'report');
        }
        const reports = setCombiner(digests(), { line: 1, slot: 1 }, { recipe: 'report', isFlipped: false, isOutputUp: false });
        const ready = setFilter(setFilter(reports, 1, only('big_edit')), 2, only('hot_topic'));
        const made = forecast(ready).find(({ type }) => type === 'report')!;
        expect(forecastSpecial(digests(), 'report')!.count).toBeGreaterThanOrEqual(made.count);
        // This one needs a second combiner.
        expect(forecastSpecial(digests(), 'front_page')).toBeNull();
        expect(forecastSpecial(digests(), 'digest')).toBeNull();
    });

    test('a level 1 filter can choose only a source, and special orders respect that', () => {
        const start = twoLines({ moneyCents: 1_000_000, lines: [1, 2].map((line) => makeLine(line, WIKI, { filterLevel: 1 })) });
        const state = buyMachine(start, { kind: 'combiner', line: 1, slot: 1, recipe: 'digest', isFlipped: false, isOutputUp: false });
        // News on one line and Wikipedia on the other: two sources are enough.
        expect(forecastSpecial(state, 'exclusive')).not.toBeNull();
        const makesReports = (factory: FactoryState) => setCombiner(factory, { line: 1, slot: 1 }, { recipe: 'report', isFlipped: false, isOutputUp: false });
        const mixed = forecastSpecial(makesReports(state), 'digest')!;
        expect(mixed.count).toBeLessThan(forecastSpecial(makesReports(digests()), 'digest')!.count);
    });
});

describe('delivery', () => {
    test('takes the goods, pays more than the truck and leaves the truck alone', () => {
        const state = withOrders([order()], [plain('edit', 12)]);
        const after = deliverOrder(state, 1, BASE_MULTIPLIERS);
        expect(after.moneyCents - state.moneyCents).toBe((10 * 200 * PAY_PERCENT.usual) / 100);
        expect(after.stacks).toEqual([plain('edit', 2)]);
        expect(after.orders.open).toEqual([]);
        expect(after.truckReadyAt).toBe(state.truckReadyAt);
        const special = withOrders([order({ kind: 'special' })], [plain('edit', 12)]);
        expect(deliverOrder(special, 1, BASE_MULTIPLIERS).moneyCents).toBe(special.moneyCents + 10 * 200 * 2);
    });

    test('scanned goods are taken first and keep their price', () => {
        const state = withOrders([order()], [plain('edit', 8), plain('edit', 4, true)]);
        const after = deliverOrder(state, 1, BASE_MULTIPLIERS);
        expect(after.stacks).toEqual([plain('edit', 2)]);
        expect(after.moneyCents).toBe(totalValue([plain('edit', 6), plain('edit', 4, true)], BASE_MULTIPLIERS, 'usual'));
    });

    test('nothing happens until everything is there, and packs are not boxes', () => {
        const items = [{ type: 'edit' as const, packed: false, count: 10 }, { type: 'big_edit' as const, packed: false, count: 1 }];
        const state = withOrders([order({ items })], [plain('edit', 30), { ...plain('big_edit', 5), packed: true }]);
        expect(isOrderReady(state, state.orders.open[0]!)).toBe(false);
        expect(() => deliverOrder(state, 1, BASE_MULTIPLIERS)).toThrow('NOT_ENOUGH_STOCK');
        expect(orderValue(state, state.orders.open[0]!, BASE_MULTIPLIERS)).toBe(2_600 + 650);
        expect(() => deliverOrder(state, 7, BASE_MULTIPLIERS)).toThrow('ORDER_NOT_FOUND');
    });

    test('"load best" leaves the goods of open orders alone, by hand they can be sold', () => {
        const state = withOrders([order(), order({ id: 2, items: [{ type: 'edit', packed: false, count: 5 }] })], [plain('edit', 20), plain('hot_topic', 1)]);
        expect(withoutOrdered(state)).toEqual([plain('edit', 5), plain('hot_topic', 1)]);
        expect(countSlots(pickBest(state, BASE_MULTIPLIERS, 'truck'))).toBe(6);
        const byHand = sell(state, { via: 'truck', stacks: [plain('edit', 20)] }, BASE_MULTIPLIERS, START);
        expect(byHand.stacks).toEqual([plain('hot_topic', 1)]);
    });
});
