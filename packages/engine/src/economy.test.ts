import { describe, expect, test } from 'bun:test';
import { EVENT_TYPES, PRODUCT_TYPES, type FactoryState, type LineFilter, type Stack } from '@my-app/types';
import { ARM, BASE_PRICE_CENTS, COMBINER, EXPECTED_PER_DAY, FILTER, LINE_BELT, LINES, MACHINE_FILTER, PACKER, PRICE_CHANGE, SCANNER, TRUCK, WAREHOUSE } from './balance';
import { buyLine, buyMachine, buyUpgrade, createStarterFactory, moveMachine, nextMachineCost, setFilter } from './build';
import { isFilterAllowed, matchesKeywords } from './filter';
import { BASE_MULTIPLIERS, nextMultiplier, partsValue, priceSteps, stackValue } from './prices';
import { pickBest, sell } from './sale';
import { makeFactory, makeLine, START } from './testing';

const EDITS: LineFilter = { kind: 'type', type: 'edit' };
const stack = (count: number, packed = false) => ({ type: 'edit' as const, scanned: false, packed, count });
const rich = (extra: Partial<FactoryState> = {}) => makeFactory({ moneyCents: 100_000_000, ...extra });

test('all upgrades cost $1,835,880 together', () => {
    const sum = (costs: readonly number[]) => costs.reduce((total, cost) => total + cost, 0);
    const lines = LINES.costs.length + 1;
    // One scanner and one packer on every line, each with its filter.
    const total =
        (sum(ARM.costs) + sum(FILTER.costs) + sum(SCANNER.speedCosts) + 2 * MACHINE_FILTER.cost) * lines +
        [WAREHOUSE.costs, TRUCK.costs, LINE_BELT.costs, LINES.costs, PACKER.costs, SCANNER.costs, COMBINER.costs].reduce((all, costs) => all + sum(costs), 0);
    expect(total).toBe(183_588_000);
});

test('the starter stock brings $42 by truck', () => {
    const sold = sell(createStarterFactory(START), { via: 'truck', stacks: 'best' }, BASE_MULTIPLIERS, START);
    expect(sold.moneyCents).toBe(4200);
    expect(sold.stacks).toEqual([]);
});

describe('prices', () => {
    test('truck, black market, pack and rarity multiply the base price', () => {
        const twice = { ...BASE_MULTIPLIERS, edit: 2000 };
        expect(stackValue(stack(1), BASE_MULTIPLIERS, 'truck')).toBe(200);
        expect(stackValue(stack(1), BASE_MULTIPLIERS, 'black_market')).toBe(140);
        expect(stackValue(stack(1, true), BASE_MULTIPLIERS, 'truck')).toBe(2600);
        expect(stackValue(stack(1), twice, 'truck')).toBe(400);
        expect(stackValue(stack(3, true), twice, 'black_market')).toBe(3 * 2600 * 2 * 0.7);
    });

    test('a stack is rounded down once', () => {
        const odd = { ...BASE_MULTIPLIERS, edit: 1003 };
        expect(stackValue(stack(1), odd, 'black_market')).toBe(140); // 140.42
        expect(stackValue(stack(3), odd, 'black_market')).toBe(421); // 421.26
    });

    test('the largest possible stack is still an exact number', () => {
        const most = Math.max(...WAREHOUSE.slots);
        const top = Object.fromEntries(EVENT_TYPES.map((type) => [type, PRICE_CHANGE.max])) as typeof BASE_MULTIPLIERS;
        const exact = (BigInt(most) * 50_000n * 2n * 13n * 7n) / 10n;
        expect(BigInt(stackValue({ type: 'ai_release', scanned: false, packed: true, count: most }, top, 'black_market'))).toBe(exact);
    });

    test('the steps of a price say what each machine has added', () => {
        const steps = (type: Stack['type'], scanned = false, packed = false) =>
            priceSteps({ type, scanned, packed }, BASE_MULTIPLIERS).map(({ from, cents }) => [from, cents]);
        expect(steps('new_article')).toEqual([['boxes', 800]]);
        expect(steps('new_article', true)).toEqual([['boxes', 800], ['scanner', 400]]);
        expect(steps('edit', false, true)).toEqual([['boxes', 2000], ['packer', 600]]);
        expect(steps('digest', true)).toEqual([['boxes', 1100], ['combiner', 1650], ['scanner', 1375]]);
    });

    test('the steps always make the price of the thing, also with odd prices of the day', () => {
        const odd = Object.fromEntries(EVENT_TYPES.map((type, index) => [type, 1003 + index * 77])) as typeof BASE_MULTIPLIERS;
        for (const type of [...EVENT_TYPES, ...PRODUCT_TYPES]) {
            for (const [scanned, packed] of [[false, false], [true, false], [false, true], [true, true]] as const) {
                const steps = priceSteps({ type, scanned, packed }, odd);
                const total = steps.reduce((sum, { cents }) => sum + cents, 0);
                expect(total).toBe(stackValue({ type, scanned, packed, count: 1 }, odd, 'truck'));
                expect(steps.every(({ cents }) => cents > 0)).toBe(true);
            }
        }
    });

    test('a product costs its boxes at the prices of today times the recipe', () => {
        const price = (type: Stack['type'], extra: Partial<Stack> = {}, prices = BASE_MULTIPLIERS) =>
            stackValue({ type, scanned: false, packed: false, count: 1, ...extra }, prices, 'truck');
        expect(PRODUCT_TYPES.map((type) => [type, partsValue(type, BASE_MULTIPLIERS), price(type)])).toEqual([
            ['digest', 1100, 2750],
            ['checked_article', 1400, 2800],
            ['report', 3500, 6300],
            ['exclusive', 6000, 30_000],
            ['front_page', 3900, 11_700],
            ['sensation', 5100, 12_750],
            ['day_map', 3900, 9750],
        ]);
        expect(price('front_page', {}, { ...BASE_MULTIPLIERS, hot_topic: 2000 })).toBe((1400 + 5000) * 3);
        expect(price('digest', { scanned: true })).toBe(4125);
        expect(price('digest', { scanned: true, packed: true })).toBe(2750 * 1.5 * 13);
    });

    test('the dearest full warehouse is still an exact number', () => {
        const top = Object.fromEntries(EVENT_TYPES.map((type) => [type, PRICE_CHANGE.max])) as typeof BASE_MULTIPLIERS;
        const stack = { type: 'exclusive', scanned: true, packed: true, count: Math.max(...WAREHOUSE.slots) } as const;
        expect(stackValue(stack, top, 'black_market')).toBe(491_400_000);
    });

    test('a type gets dearer when it is rare, slowly and within limits', () => {
        const usual = EXPECTED_PER_DAY.edit;
        expect(nextMultiplier('edit', usual, 7, 1000)).toBe(1000);
        expect(nextMultiplier('edit', usual / 1.21, 7, 1000)).toBe(1100);
        expect(nextMultiplier('edit', usual / 100, 7, 1000)).toBe(1200);
        expect(nextMultiplier('edit', usual * 100, 7, 1000)).toBe(800);
        expect(nextMultiplier('edit', 0, 7, 1900)).toBe(2000);
        expect(nextMultiplier('edit', usual * 100, 7, 510)).toBe(500);
    });

    test('there is no change until there is enough data', () => {
        expect(nextMultiplier('edit', 0, 6, 1000)).toBe(1000);
        expect(nextMultiplier('ai_release', 0, 29, 1000)).toBe(1000);
        expect(nextMultiplier('ai_release', 0, 30, 1000)).toBe(1200);
    });

    test('an earthquake always costs the same', () => {
        expect(BASE_PRICE_CENTS.earthquake).toBe(1500);
        for (const count of [0, 1, 10_000]) expect(nextMultiplier('earthquake', count, 60, 1000)).toBe(1000);
    });
});

describe('selling', () => {
    const stock = makeFactory({
        stacks: [stack(30), stack(4, true), { type: 'new_article', scanned: false, packed: false, count: 3 }],
        safe: [{ eventId: 7, type: 'ai_release', caughtAt: START }],
    });

    test('"best" fills the truck with the most valuable boxes', () => {
        const best = pickBest(stock, BASE_MULTIPLIERS, 'truck');
        expect(best).toEqual([stack(4, true), { type: 'new_article', scanned: false, packed: false, count: 3 }, stack(13)]);
    });

    test('the truck leaves and is back in 5 minutes', () => {
        const sold = sell(stock, { via: 'truck', stacks: [stack(1)] }, BASE_MULTIPLIERS, START);
        const again = (now: number) => () => sell(sold, { via: 'truck', stacks: [stack(1)] }, BASE_MULTIPLIERS, now);
        expect(again(START + 5 * 60_000 - 1)).toThrow('TRUCK_AWAY');
        expect(again(START + 5 * 60_000)().moneyCents).toBe(400);
        expect(sell(sold, { via: 'black_market', stacks: [stack(1)] }, BASE_MULTIPLIERS, START).moneyCents).toBe(340);
    });

    test('a box from the safe takes a place in the truck or goes for 70%', () => {
        const sale = { stacks: [], safeEventIds: [7, 7] };
        const byTruck = sell(stock, { via: 'truck', ...sale }, BASE_MULTIPLIERS, START);
        expect([byTruck.moneyCents, byTruck.safe]).toEqual([50_000, []]);
        expect(sell(stock, { via: 'black_market', ...sale }, BASE_MULTIPLIERS, START).moneyCents).toBe(35_000);
        const tooMuch = { via: 'truck' as const, stacks: [stack(20)], safeEventIds: [7] };
        expect(() => sell(stock, tooMuch, BASE_MULTIPLIERS, START)).toThrow('TRUCK_TOO_SMALL');
    });

    test('nobody can sell what they do not have', () => {
        const sellStacks = (stacks: FactoryState['stacks'], safeEventIds: number[] = []) => () =>
            sell(stock, { via: 'black_market', stacks, safeEventIds }, BASE_MULTIPLIERS, START);
        expect(sellStacks([stack(31)])).toThrow('NOT_ENOUGH_STOCK');
        // The same stack twice is counted together.
        expect(sellStacks([stack(20), stack(20)])).toThrow('NOT_ENOUGH_STOCK');
        expect(sellStacks([], [8])).toThrow('NOT_ENOUGH_STOCK');
        expect(sellStacks([])).toThrow('NOTHING_TO_SELL');
    });
});

describe('building', () => {
    test('an upgrade costs money and has a last level', () => {
        const poor = makeFactory({ moneyCents: ARM.costs[0] - 1 });
        expect(() => buyUpgrade(poor, { kind: 'arm', line: 1 })).toThrow('NOT_ENOUGH_MONEY');
        let state = rich();
        for (const cost of ARM.costs) {
            const next = buyUpgrade(state, { kind: 'arm', line: 1 });
            expect(state.moneyCents - next.moneyCents).toBe(cost);
            state = next;
        }
        expect(state.lines[0]!.armLevel).toBe(5);
        expect(() => buyUpgrade(state, { kind: 'arm', line: 1 })).toThrow('MAX_LEVEL');
        expect(() => buyUpgrade(state, { kind: 'arm', line: 2 })).toThrow('LINE_NOT_FOUND');
    });

    test('lines are added under the last one, eight at most', () => {
        const all = LINES.costs.reduce((state) => buyLine(state, START), rich());
        expect(all.lines.map(({ position }) => position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
        expect(rich().moneyCents - all.moneyCents).toBe(78_340_000);
        expect(() => buyLine(all, START)).toThrow('MAX_LEVEL');
    });

    test('a filter needs its level', () => {
        const state = rich();
        expect(() => setFilter(state, 1, EDITS)).toThrow('FILTER_LEVEL_TOO_LOW');
        const next = setFilter(buyUpgrade(state, { kind: 'filter', line: 1 }), 1, EDITS);
        expect(next.lines[0]!.filter).toEqual(EDITS);
        const keywords = (count: number): LineFilter => ({
            kind: 'custom',
            types: ['edit'],
            keywords: Array.from({ length: count }, (_, i) => `word${i}`),
        });
        expect([isFilterAllowed(keywords(5), 3), isFilterAllowed(keywords(6), 3)]).toEqual([true, false]);
    });

    test('keywords ignore case, also in Ukrainian', () => {
        expect(matchesKeywords('Новини Києва', ['КИЄВ'])).toBe(true);
        expect(matchesKeywords('Claude 5 is out', ['gemini', 'claude'])).toBe(true);
        expect(matchesKeywords('Prague', ['praha'])).toBe(false);
    });

    const twoLines = rich({ lines: [makeLine(1, EDITS), makeLine(2, EDITS), makeLine(3, EDITS, { filterLevel: 1 })] });

    test('packers need filter level 2, a free place and a line of their own', () => {
        const state = buyMachine(twoLines, { kind: 'packer', line: 1, slot: 1 });
        expect(state.moneyCents).toBe(twoLines.moneyCents - PACKER.costs[0]);
        expect(nextMachineCost(state, 'packer')).toBe(PACKER.costs[1]);
        expect(() => buyMachine(state, { kind: 'packer', line: 1, slot: 1 })).toThrow('SLOT_TAKEN');
        expect(() => buyMachine(state, { kind: 'packer', line: 1, slot: 2 })).toThrow('PACKER_ON_LINE');
        expect(() => buyMachine(state, { kind: 'packer', line: 3, slot: 1 })).toThrow('FILTER_LEVEL_TOO_LOW');
        expect(() => buyMachine(state, { kind: 'packer', line: 2, slot: 4 })).toThrow('MACHINE_NOT_FOUND');
    });

    test('moving a packer is free and loses no boxes', () => {
        const bought = buyMachine(twoLines, { kind: 'packer', line: 1, slot: 1 });
        const waiting = { ...bought, lines: [makeLine(1, EDITS, { packBuffer: { edit: 7 } }), ...bought.lines.slice(1)] };
        const sameLine = moveMachine(waiting, { line: 1, slot: 1 }, { line: 1, slot: 3 });
        expect(sameLine.lines[0]!.packBuffer).toEqual({ edit: 7 });
        const moved = moveMachine(waiting, { line: 1, slot: 1 }, { line: 2, slot: 2 });
        expect(moved.machines).toEqual([{ kind: 'packer', line: 2, slot: 2 }]);
        expect(moved.stacks).toEqual([stack(7)]);
        expect(moved.lines[0]!.packBuffer).toEqual({});
        expect(moved.moneyCents).toBe(waiting.moneyCents);
        const full = { ...waiting, stacks: [stack(95)] };
        expect(() => moveMachine(full, { line: 1, slot: 1 }, { line: 2, slot: 2 })).toThrow('WAREHOUSE_FULL');
        expect(() => moveMachine(waiting, { line: 2, slot: 1 }, { line: 2, slot: 2 })).toThrow('MACHINE_NOT_FOUND');
    });
});
