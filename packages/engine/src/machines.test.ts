import { describe, expect, test } from 'bun:test';
import type { EventType, FactoryMachine, FactoryState, FilterType, LineFilter, MachineFilter } from '@my-app/types';
import { COMBINER, MACHINE_FILTER, REFUND_PERCENT, SCANNER, WAREHOUSE } from './balance';
import { SLOT_MS } from './belt';
import { buyMachine, buyUpgrade, emptyShelf, emptyTray, feedCombiner, packByHand, freePlaces, goodsInside, machineRefund, moveMachine, nextMachineCost, removeMachine, setCombiner, setMachineFilter, upgradeCost } from './build';
import type { KeywordMatches } from './filter';
import { bestFlip, partProblems } from './machines';
import { areLinesStopped, settle } from './settle';
import { makeBelt, makeCombiner, makeFactory, makeLine, START } from './testing';
import { scanCooldownMs } from './travel';
import { countSlots, freeSlots, isLineStopped, keptSlots, lineStop, warehouseSlots } from './warehouse';

const NONE: KeywordMatches = new Map();
const only = (type: FilterType): LineFilter => ({ kind: 'type', type });
const full = [{ type: 'hot_topic' as const, scanned: false, packed: false, count: WAREHOUSE.slots[0] }];
const plain = (type: FactoryState['stacks'][number]['type'], count: number) => ({ type, scanned: false, packed: false, count });

/** Sends boxes one by one, far enough from each other for every arm. */
const run = (state: FactoryState, types: readonly EventType[], gap = 20) => {
    const belt = makeBelt(types.flatMap((type) => [type, ...Array.from({ length: gap - 1 }, () => null)]), START + SLOT_MS);
    return settle(state, belt, NONE, START + (types.length * gap + 20) * SLOT_MS);
};
const factory = (filters: LineFilter[], machines: FactoryMachine[], extra: Partial<FactoryState> = {}) =>
    makeFactory({ lines: filters.map((filter, index) => makeLine(index + 1, filter)), machines, ...extra });
const traysOf = ({ machines }: FactoryState) => machines.flatMap((one) => (one.kind === 'combiner' ? [one.trays] : []));

describe('combiner', () => {
    const digest = (extra: Partial<FactoryState> = {}, settings = {}) =>
        factory([only('edit'), only('big_edit')], [makeCombiner(1, 1, 'digest', settings)], extra);

    test('takes each part from its own line and gives the product to the lower one', () => {
        const { state, catches } = run(digest(), ['edit', 'edit', 'big_edit', 'edit']);
        expect(state.stacks).toEqual([plain('digest', 1)]);
        expect(traysOf(state)).toEqual([[0, 0]]);
        expect(catches.map(({ to }) => to)).toEqual(['machine', 'machine', 'machine', 'warehouse']);
        expect(catches[3]!.steps).toEqual([
            { did: 'combine', line: 2, slot: 1, goods: { type: 'digest', scanned: false, packed: false } },
        ]);
    });

    test('the product leaves on the upper line when the player wants it, and goes through the machines there', () => {
        const scanner: FactoryMachine = { kind: 'scanner', line: 1, slot: 2, readyAt: 0, speedLevel: 1 };
        const up = digest();
        const state = { ...up, machines: [makeCombiner(1, 1, 'digest', { isOutputUp: true }), scanner] };
        const { state: end, catches } = run(state, ['edit', 'edit', 'big_edit', 'edit']);
        expect(end.stacks).toEqual([{ ...plain('digest', 1), scanned: true }]);
        expect(catches.at(-1)!.steps.map(({ did, line, slot }) => [did, line, slot])).toEqual([
            ['combine', 1, 1],
            ['scan', 1, 2],
        ]);
    });

    test('two combiners in a row also work upwards', () => {
        const state = factory(
            [only('hot_topic'), only('edit'), only('new_article')],
            [makeCombiner(1, 2, 'front_page', { isFlipped: true }), makeCombiner(2, 1, 'checked_article', { isOutputUp: true })],
        );
        expect(partProblems(state, makeCombiner(1, 2, 'front_page', { isFlipped: true }))).toEqual([]);
        expect(bestFlip(state, { line: 1, slot: 2, recipe: 'front_page' })).toBe(true);
        expect(run(state, ['hot_topic', 'edit', 'edit', 'edit', 'new_article']).state.stacks).toEqual([plain('front_page', 1)]);

        const down = { ...state, machines: [state.machines[0]!, makeCombiner(2, 1, 'checked_article')] };
        expect(partProblems(down, makeCombiner(1, 2, 'front_page', { isFlipped: true }))).toEqual([
            { type: 'checked_article', line: 2, reason: 'output' },
        ]);
    });

    test('turning the product to the other line keeps the parts inside', () => {
        const state = digest({}, { trays: [2, 0] });
        const next = setCombiner(state, { line: 1, slot: 1 }, { recipe: 'digest', isFlipped: false, isOutputUp: true });
        expect(next.machines).toEqual([makeCombiner(1, 1, 'digest', { trays: [2, 0], isOutputUp: true })]);
    });

    test('a part that comes on the wrong line rides on, and flipping helps', () => {
        const boxes: EventType[] = ['edit', 'edit', 'edit', 'big_edit'];
        const wrong = factory([only('big_edit'), only('edit')], [makeCombiner(1, 1, 'digest')]);
        expect(run(wrong, boxes).state.stacks).toEqual([plain('edit', 3), plain('big_edit', 1)]);
        expect(bestFlip(wrong, { line: 1, slot: 1, recipe: 'digest' })).toBe(true);
        const flipped = { ...wrong, machines: [makeCombiner(1, 1, 'digest', { isFlipped: true })] };
        expect(run(flipped, boxes).state.stacks).toEqual([plain('digest', 1)]);
    });

    test('surplus rides on to the warehouse until only the places for products are left', () => {
        const edits = Array.from({ length: COMBINER.trayPlaces + 4 }, () => 'edit' as const);
        const kept = keptSlots(digest());
        const almost = { stacks: [plain('hot_topic', WAREHOUSE.slots[0] - kept - 3)] };
        const { state, catches } = run(digest(almost), edits);
        expect(catches).toHaveLength(COMBINER.trayPlaces + 3);
        expect(traysOf(state)).toEqual([[COMBINER.trayPlaces, 0]]);
        expect(state.stacks).toEqual([plain('edit', 3), ...almost.stacks]);
        expect(lineStop(state, state.lines[0]!)).toBe('waiting');
        expect(areLinesStopped(state)).toBe(false);
        // The missing part comes: the product takes a kept place, and the line has room for parts again.
        const next = settle(state, makeBelt(['big_edit'], state.settledAt + SLOT_MS), NONE, state.settledAt + 60_000).state;
        expect(next.stacks).toContainEqual(plain('digest', 1));
        expect(lineStop(next, next.lines[0]!)).toBeNull();
    });

    test('surplus is scanned and packed on its way like any other box', () => {
        const state = factory(
            [only('edit'), only('big_edit')],
            [makeCombiner(1, 1, 'digest', { trays: [COMBINER.trayPlaces, 0] }), { kind: 'scanner', line: 1, slot: 2, readyAt: 0, speedLevel: 1 }],
        );
        expect(run(state, ['edit']).state.stacks).toEqual([{ ...plain('edit', 1), scanned: true }]);
    });

    test('the places for products are kept only from surplus', () => {
        const state = digest({ stacks: [plain('hot_topic', WAREHOUSE.slots[0] - 1)] });
        const other = { ...state, lines: [{ ...state.lines[0]!, filter: only('new_article') }, state.lines[1]!] };
        expect(run(other, ['new_article']).state.stacks).toContainEqual(plain('new_article', 1));
    });

    test('in a full warehouse the trays fill up, and the last part of a product is not taken', () => {
        const { state } = run(digest({ stacks: full }), ['edit', 'edit', 'edit', 'edit', 'big_edit']);
        expect(traysOf(state)).toEqual([[4, 0]]);
        expect(state.stacks).toEqual(full);
        expect(isLineStopped(state, state.lines[1]!)).toBe(true);
        expect(lineStop(state, state.lines[1]!)).toBe('full');
    });

    test('two combiners in a row make a product of three kinds of boxes', () => {
        const state = factory(
            [only('edit'), only('new_article'), only('hot_topic')],
            [makeCombiner(1, 1, 'checked_article'), makeCombiner(2, 2, 'front_page')],
        );
        const { state: end, catches } = run(state, ['hot_topic', 'edit', 'edit', 'edit', 'new_article']);
        expect(end.stacks).toEqual([plain('front_page', 1)]);
        expect(catches.at(-1)!.steps.map(({ did, line, slot }) => [did, line, slot])).toEqual([
            ['combine', 2, 1],
            ['combine', 3, 2],
        ]);
    });

    test('scanned goods and packs pass by', () => {
        const scanned = factory([only('edit'), only('big_edit')], [
            { kind: 'scanner', line: 2, slot: 1, readyAt: 0, speedLevel: 1 },
            makeCombiner(1, 2, 'digest'),
        ]);
        const { state } = run(scanned, ['edit', 'edit', 'edit', 'big_edit']);
        expect(state.stacks).toEqual([{ ...plain('big_edit', 1), scanned: true }]);
        expect(traysOf(state)).toEqual([[3, 0]]);
    });

    test('says what will not come and why', () => {
        const state = factory(
            [only('edit'), only('new_article'), only('big_edit')],
            [makeCombiner(1, 1, 'checked_article'), { kind: 'scanner', line: 3, slot: 1, readyAt: 0, speedLevel: 1 }],
        );
        const ask = (recipe: 'front_page' | 'sensation' | 'digest', slot: number, line = 2) =>
            partProblems(state, { line, slot, recipe, isFlipped: false });
        expect(ask('front_page', 2)).toEqual([{ type: 'hot_topic', line: 3, reason: 'filter' }]);
        // To the left of the first combiner there is nothing to take.
        expect(ask('front_page', 1)[0]).toEqual({ type: 'checked_article', line: 2, reason: 'combiner' });
        expect(ask('sensation', 2)[0]).toEqual({ type: 'report', line: 2, reason: 'combiner' });
        expect(ask('digest', 2)).toEqual([
            { type: 'edit', line: 2, reason: 'filter' },
            { type: 'big_edit', line: 3, reason: 'scanner' },
        ]);
        expect(partProblems(state, { line: 1, slot: 1, recipe: 'checked_article', isFlipped: false })).toEqual([]);
    });
});

describe('scanner', () => {
    const scanner: FactoryMachine = { kind: 'scanner', line: 1, slot: 1, readyAt: 0, speedLevel: 1 };

    test('works slowly, and the rest rides on without it', () => {
        const state = makeFactory({ lines: [makeLine(1, only('edit'), { armLevel: 5 })], machines: [scanner], warehouseLevel: 5 });
        const { state: end, catches } = run(state, Array.from({ length: 600 }, () => 'edit'), 1);
        const scanned = end.stacks.find((stack) => stack.scanned)!.count;
        // 10 minutes of the belt.
        expect(Math.abs(scanned - 10 * SCANNER.perMinute[0])).toBeLessThanOrEqual(1);
        expect(countSlots(end.stacks)).toBe(catches.length);
    });

    test('every step of the speed makes the rest shorter', () => {
        const scannedOf = (speedLevel: number, seconds: number) => {
            const lines = [makeLine(1, only('edit'), { armLevel: 5 })];
            const { state } = run(makeFactory({ lines, machines: [{ ...scanner, speedLevel }] }), ['edit', 'edit'], seconds);
            return state.stacks.find((stack) => stack.scanned)!.count;
        };
        expect([1, 2, 3, 4].map((level) => scanCooldownMs(level) / 1000)).toEqual([20, 15, 12, 10]);
        for (const level of [1, 2, 3, 4]) {
            const seconds = scanCooldownMs(level) / 1000;
            expect([scannedOf(level, seconds - 1), scannedOf(level, seconds)]).toEqual([1, 2]);
        }
    });

    test('scanned goods wait for the packer apart, and a pack is not scanned', () => {
        const packer: FactoryMachine = { kind: 'packer', line: 1, slot: 2 };
        const edits = (count: number) => Array.from({ length: count }, () => 'edit' as const);
        const { state } = run(factory([only('edit')], [scanner, packer]), edits(12));
        expect(state.stacks).toEqual([{ type: 'edit', scanned: true, packed: true, count: 1 }]);
        expect(state.lines[0]!.packBuffer).toEqual({ 'edit:scanned': 2 });

        const wrongOrder = factory([only('edit')], [{ ...packer, slot: 1 }, { ...scanner, slot: 2 }]);
        expect(run(wrongOrder, edits(10)).state.stacks).toEqual([{ type: 'edit', scanned: false, packed: true, count: 1 }]);
    });

    test('takes products too', () => {
        const machines = [makeCombiner(1, 1, 'digest'), { ...scanner, line: 2, slot: 2 }];
        const { state } = run(factory([only('edit'), only('big_edit')], machines), ['edit', 'edit', 'edit', 'big_edit']);
        expect(state.stacks).toEqual([{ type: 'digest', scanned: true, packed: false, count: 1 }]);
    });
});

describe('buying and moving', () => {
    const rich = (machines: FactoryMachine[] = [], extra: Partial<FactoryState> = {}) =>
        factory([only('edit'), only('big_edit'), only('hot_topic')], machines, { moneyCents: 100_000_000, ...extra });
    const order = { kind: 'combiner', recipe: 'digest', isFlipped: false, isOutputUp: false } as const;

    test('a combiner needs the same free place on two lines', () => {
        const state = buyMachine(rich(), { ...order, line: 1, slot: 2 });
        expect(rich().moneyCents - state.moneyCents).toBe(COMBINER.costs[0]);
        expect(state.machines).toEqual([makeCombiner(1, 2, 'digest')]);
        expect(() => buyMachine(state, { ...order, line: 2, slot: 2 })).toThrow('SLOT_TAKEN');
        expect(() => buyMachine(state, { kind: 'scanner', line: 2, slot: 2 })).toThrow('SLOT_TAKEN');
        expect(() => buyMachine(state, { ...order, line: 3, slot: 1 })).toThrow('NO_LINE_BELOW');
        expect(() => buyMachine(state, { ...order, line: 4, slot: 1 })).toThrow('LINE_NOT_FOUND');
    });

    test('four combiners at most', () => {
        const three = [makeCombiner(1, 1, 'digest'), makeCombiner(1, 2, 'digest'), makeCombiner(1, 3, 'digest')];
        const state = factory([1, 2, 3, 4].map(() => only('edit')), three, { moneyCents: 100_000_000 });
        const four = buyMachine(state, { ...order, line: 3, slot: 1 });
        expect(state.moneyCents - four.moneyCents).toBe(COMBINER.costs[3]);
        expect(nextMachineCost(four, 'combiner')).toBeNull();
        expect(() => buyMachine(four, { ...order, line: 3, slot: 2 })).toThrow('MAX_LEVEL');
    });

    test('one scanner on a line', () => {
        const state = buyMachine(rich(), { kind: 'scanner', line: 1, slot: 1 });
        expect(() => buyMachine(state, { kind: 'scanner', line: 1, slot: 2 })).toThrow('SCANNER_ON_LINE');
        expect(nextMachineCost(state, 'scanner')).toBe(SCANNER.costs[1]);
    });

    test('a combiner moves with its parts, also onto one of its own places', () => {
        const state = rich([makeCombiner(1, 1, 'digest', { trays: [2, 0] })]);
        // Asked from its lower line.
        const moved = moveMachine(state, { line: 2, slot: 1 }, { line: 2, slot: 1 });
        expect(moved.machines).toEqual([makeCombiner(2, 1, 'digest', { trays: [2, 0] })]);
        expect(() => moveMachine(state, { line: 1, slot: 1 }, { line: 3, slot: 1 })).toThrow('NO_LINE_BELOW');
        expect(freePlaces(state, state.machines[0]!)).toHaveLength(5);
    });

    test('a new recipe sends the old parts to the warehouse', () => {
        const state = rich([makeCombiner(1, 1, 'digest', { trays: [5, 1] })]);
        const settings = { recipe: 'report', isFlipped: true, isOutputUp: false } as const;
        const place = { line: 1, slot: 1 };
        const next = setCombiner(state, place, settings);
        expect(next.machines).toEqual([makeCombiner(1, 1, 'report', { isFlipped: true })]);
        expect(next.stacks).toEqual([plain('edit', 5), plain('big_edit', 1)]);
        expect(traysOf(setCombiner(state, place, { ...settings, recipe: 'digest' }))).toEqual([[5, 1]]);
        expect(() => setCombiner({ ...state, stacks: full }, place, settings)).toThrow('WAREHOUSE_FULL');
        expect(() => setCombiner(state, { line: 1, slot: 2 }, settings)).toThrow('MACHINE_NOT_FOUND');
    });

    test('a removed machine gives back a part of what the last one of its kind cost', () => {
        const first = buyMachine(rich(), { kind: 'scanner', line: 1, slot: 1 });
        const second = buyMachine(first, { kind: 'scanner', line: 2, slot: 1 });
        const back = (SCANNER.costs[1] * REFUND_PERCENT) / 100;
        expect(machineRefund(second, second.machines[1]!)).toBe(back);
        const removed = removeMachine(second, { line: 1, slot: 1 });
        expect(removed.moneyCents).toBe(second.moneyCents + back);
        expect(removed.machines).toEqual([expect.objectContaining({ kind: 'scanner', line: 2 })]);
        expect(() => removeMachine(removed, { line: 1, slot: 1 })).toThrow('MACHINE_NOT_FOUND');
    });

    test('buying and removing in any order never earns money', () => {
        const start = rich();
        for (const kind of ['packer', 'scanner'] as const) {
            let state = start;
            for (const line of [1, 2, 3]) state = buyMachine(state, { kind, line, slot: 1 });
            for (const line of [1, 2, 3]) {
                const before = state;
                state = removeMachine(state, { line, slot: 1 });
                const again = buyMachine(state, { kind, line, slot: 1 });
                expect(again.moneyCents).toBeLessThan(before.moneyCents);
            }
            expect(state.machines).toEqual([]);
            expect(state.moneyCents).toBeLessThan(start.moneyCents);
        }
    });

    test('what waited in a removed machine goes to the warehouse, or the machine stays', () => {
        const combiner = rich([makeCombiner(1, 1, 'digest', { trays: [2, 1] })]);
        // Asked from its lower line.
        const removed = removeMachine(combiner, { line: 2, slot: 1 });
        expect(removed.machines).toEqual([]);
        expect(removed.stacks).toEqual([plain('edit', 2), plain('big_edit', 1)]);
        expect(() => removeMachine({ ...combiner, stacks: full }, { line: 1, slot: 1 })).toThrow('WAREHOUSE_FULL');

        const packer = rich([{ kind: 'packer', line: 1, slot: 1 }]);
        const waiting = { ...packer, lines: [{ ...packer.lines[0]!, packBuffer: { edit: 4 } }, ...packer.lines.slice(1)] };
        const emptied = removeMachine(waiting, { line: 1, slot: 1 });
        expect(emptied.lines[0]!.packBuffer).toEqual({});
        expect(emptied.stacks).toEqual([plain('edit', 4)]);
    });

    test('the notifier is free, so nothing comes back', () => {
        const state = rich([{ kind: 'notifier', line: 1, slot: 1 }]);
        expect(removeMachine(state, { line: 1, slot: 1 })).toEqual({ ...state, machines: [] });
    });

    test('a packer with scanned goods inside can move', () => {
        const state = rich([{ kind: 'packer', line: 1, slot: 1 }]);
        const waiting = { ...state, lines: [{ ...state.lines[0]!, packBuffer: { 'digest:scanned': 3, edit: 1 } }, ...state.lines.slice(1)] };
        expect(moveMachine(waiting, { line: 1, slot: 1 }, { line: 2, slot: 1 }).stacks).toEqual([
            plain('edit', 1),
            { ...plain('digest', 3), scanned: true },
        ]);
    });
});

describe('filters of machines', () => {
    const place = { line: 1, slot: 1 };
    const both: LineFilter = { kind: 'custom', types: ['edit', 'big_edit'], keywords: [] };
    const scanner = (filter?: MachineFilter): FactoryMachine => ({ kind: 'scanner', ...place, readyAt: 0, speedLevel: 1, filter });
    const packer = (filter?: MachineFilter): FactoryMachine => ({ kind: 'packer', ...place, filter });
    const rich = (machine: FactoryMachine, extra: Partial<FactoryState> = {}) =>
        factory([both], [machine], { moneyCents: 100_000_000, ...extra });

    test('the scanner takes only what it should, and what it ignores does not make it busy', () => {
        const wanted = [plain('edit', 1), { ...plain('big_edit', 1), scanned: true }];
        for (const filter of [{ mode: 'only', types: ['big_edit'] }, { mode: 'except', types: ['edit'] }] satisfies MachineFilter[]) {
            expect(run(rich(scanner(filter)), ['edit', 'big_edit'], 12).state.stacks).toEqual(wanted);
        }
    });

    test('parts reach a combiner behind a scanner that ignores them', () => {
        const parts = [only('edit'), only('big_edit')];
        const behind = makeCombiner(1, 2, 'digest');
        const state = factory(parts, [scanner({ mode: 'except', types: ['edit'] }), behind]);
        expect(partProblems(state, behind)).toEqual([]);
        expect(run(state, ['edit', 'edit', 'edit', 'big_edit']).state.stacks).toEqual([plain('digest', 1)]);
        const wrong = factory(parts, [scanner({ mode: 'only', types: ['edit'] }), behind]);
        expect(partProblems(wrong, behind)).toEqual([{ type: 'edit', line: 1, reason: 'scanner' }]);
    });

    test('the packer lets the rest go on one by one', () => {
        const boxes = Array.from({ length: 20 }, (_, index): EventType => (index % 2 ? 'big_edit' : 'edit'));
        const { state } = run(rich(packer({ mode: 'only', types: ['edit'] })), boxes);
        expect(state.stacks).toEqual([{ ...plain('edit', 1), packed: true }, plain('big_edit', 10)]);
    });

    test('a filter is bought once for one machine and takes everything until it is set', () => {
        const state = rich(scanner());
        expect(() => setMachineFilter(state, place, { mode: 'except', types: [] })).toThrow('NO_MACHINE_FILTER');
        const bought = buyUpgrade(state, { kind: 'machineFilter', ...place });
        expect(state.moneyCents - bought.moneyCents).toBe(MACHINE_FILTER.cost);
        expect(bought.machines).toEqual([scanner({ mode: 'except', types: [] })]);
        expect(() => buyUpgrade(bought, { kind: 'machineFilter', ...place })).toThrow('MAX_LEVEL');
        const filter: MachineFilter = { mode: 'only', types: ['edit'] };
        expect(setMachineFilter(bought, place, filter)).toEqual({ ...bought, machines: [scanner(filter)] });

        const others = factory([both, both], [makeCombiner(1, 1, 'digest')], { moneyCents: 100_000_000 });
        expect(() => buyUpgrade(others, { kind: 'machineFilter', ...place })).toThrow('MACHINE_NOT_FOUND');
        expect(() => buyUpgrade(rich(packer()), { kind: 'scannerSpeed', ...place })).toThrow('MACHINE_NOT_FOUND');
    });

    test('goods that the packer does not take any more leave it', () => {
        const state = rich(packer({ mode: 'except', types: [] }));
        const waiting = { ...state, lines: [{ ...state.lines[0]!, packBuffer: { edit: 3, 'edit:scanned': 2, big_edit: 4 } }] };
        const next = setMachineFilter(waiting, place, { mode: 'except', types: ['edit'] });
        expect(next.lines[0]!.packBuffer).toEqual({ big_edit: 4 });
        expect(next.stacks).toEqual([plain('edit', 3), { ...plain('edit', 2), scanned: true }]);
        expect(() => setMachineFilter({ ...waiting, stacks: full }, place, { mode: 'except', types: ['edit'] })).toThrow('WAREHOUSE_FULL');
        expect(setMachineFilter({ ...waiting, stacks: full }, place, { mode: 'except', types: ['ai_news'] }).lines).toEqual(waiting.lines);
    });

    test('one shelf of a packer goes to the warehouse, as much as there is room for', () => {
        const state = rich(packer());
        const waiting = { ...state, lines: [{ ...state.lines[0]!, packBuffer: { edit: 3, 'edit:scanned': 4 } }] };
        const mixed = { ...waiting, lines: [{ ...state.lines[0]!, packBuffer: { 'edit:scanned': 4, big_edit: 1, edit: 3 } }] };
        expect(goodsInside(mixed, packer())).toEqual([plain('edit', 3), { ...plain('edit', 4), scanned: true }, plain('big_edit', 1)]);
        const next = emptyShelf(waiting, place, 'edit:scanned');
        expect(next.lines[0]!.packBuffer).toEqual({ edit: 3 });
        expect(next.stacks).toEqual([{ ...plain('edit', 4), scanned: true }]);
        expect(next.moneyCents).toBe(state.moneyCents);

        const almostFull = { ...waiting, stacks: [plain('big_edit', warehouseSlots(state) - 3)] };
        const part = emptyShelf(almostFull, place, 'edit:scanned');
        expect(part.lines[0]!.packBuffer).toEqual({ edit: 3, 'edit:scanned': 1 });
        expect(freeSlots(part)).toBe(0);
        expect(() => emptyShelf(part, place, 'edit')).toThrow('WAREHOUSE_FULL');

        expect(emptyShelf(waiting, place, 'ai_news')).toEqual(waiting);
        expect(() => emptyShelf(rich(scanner()), place, 'edit')).toThrow('MACHINE_NOT_FOUND');
    });

    test('the speed is bought for each scanner apart, moves with it, and partly comes back', () => {
        const second: FactoryMachine = { kind: 'scanner', line: 2, slot: 1, readyAt: 0, speedLevel: 1 };
        let state = factory([both, both], [scanner(), second], { moneyCents: 100_000_000 });
        const upgrade = { kind: 'scannerSpeed', ...place } as const;
        for (const cost of SCANNER.speedCosts) {
            expect(upgradeCost(state, upgrade)).toBe(cost);
            state = buyUpgrade(state, upgrade);
        }
        expect(upgradeCost(state, upgrade)).toBeNull();
        state = buyUpgrade(state, { kind: 'machineFilter', ...place });
        const spent = SCANNER.speedCosts.reduce<number>((sum, cost) => sum + cost, MACHINE_FILTER.cost);
        expect(100_000_000 - state.moneyCents).toBe(spent);
        expect(state.machines[1]).toEqual(second);

        const moved = moveMachine(state, place, { line: 1, slot: 3 });
        expect(moved.machines[0]).toMatchObject({ slot: 3, speedLevel: 4, filter: { mode: 'except', types: [] } });
        const back = Math.floor(((SCANNER.costs[1] + spent) * REFUND_PERCENT) / 100);
        expect(removeMachine(moved, { line: 1, slot: 3 }).moneyCents).toBe(state.moneyCents + back);
        expect(machineRefund(moved, second)).toBe((SCANNER.costs[1] * REFUND_PERCENT) / 100);
    });
});

describe('a part put into a combiner by hand', () => {
    const place = { line: 1, slot: 1 };
    const two = (machines: FactoryMachine[], stacks: FactoryState['stacks'], extra: Partial<FactoryState> = {}) =>
        factory([only('edit'), only('big_edit')], machines, { stacks, ...extra });

    test('goes from the warehouse into its tray, one thing for one click', () => {
        const next = feedCombiner(two([makeCombiner(1, 1, 'digest')], [plain('edit', 2)]), place, 0, START);
        expect(next.machines[0]).toMatchObject({ trays: [1, 0] });
        expect(next.stacks).toEqual([plain('edit', 1)]);
    });

    test('the last missing part makes the product, which goes through the machines to the right', () => {
        const scanner: FactoryMachine = { kind: 'scanner', line: 2, slot: 2, readyAt: 0, speedLevel: 1 };
        const start = two([makeCombiner(1, 1, 'digest', { trays: [10, 0] }), scanner], [plain('big_edit', 1)]);
        const next = feedCombiner(start, place, 1, START);
        expect(next.machines[0]).toMatchObject({ trays: [7, 0] });
        expect(next.machines[1]).toMatchObject({ readyAt: START + scanCooldownMs(1) });
        expect(next.stacks).toEqual([{ type: 'digest', scanned: true, packed: false, count: 1 }]);
    });

    test('a full warehouse has room for the product, the part has just left it', () => {
        const stacks = [plain('big_edit', 1), plain('hot_topic', WAREHOUSE.slots[0] - 1)];
        const next = feedCombiner(two([makeCombiner(1, 1, 'digest', { trays: [3, 0] })], stacks), place, 1, START);
        expect(countSlots(next.stacks)).toBe(WAREHOUSE.slots[0]);
    });

    test('takes only plain goods, never fills a tray over its size and needs a combiner', () => {
        const scanned = [{ type: 'edit' as const, scanned: true, packed: false, count: 5 }];
        expect(() => feedCombiner(two([makeCombiner(1, 1, 'digest')], scanned), place, 0, START)).toThrow('NOT_ENOUGH_STOCK');
        const full = two([makeCombiner(1, 1, 'digest', { trays: [COMBINER.trayPlaces, 0] })], [plain('edit', 1)]);
        expect(() => feedCombiner(full, place, 0, START)).toThrow('TRAY_FULL');
        expect(() => feedCombiner(two([], [plain('edit', 1)]), place, 0, START)).toThrow('MACHINE_NOT_FOUND');
    });
});

describe('between a machine and the warehouse by hand', () => {
    const place = { line: 1, slot: 1 };

    test('a tray of a combiner goes back, as much as there is room for', () => {
        const start = factory([only('edit'), only('big_edit')], [makeCombiner(1, 1, 'digest', { trays: [5, 0] })], {
            stacks: [plain('hot_topic', WAREHOUSE.slots[0] - 3)],
        });
        const next = emptyTray(start, place, 0);
        expect(next.machines[0]).toMatchObject({ trays: [2, 0] });
        expect(next.stacks).toContainEqual(plain('edit', 3));
        expect(() => emptyTray(next, place, 0)).toThrow('WAREHOUSE_FULL');
        expect(emptyTray(next, place, 1)).toBe(next);
    });

    const packer = (waiting: number, stock: number) =>
        factory([only('edit')], [{ kind: 'packer', ...place }], {
            lines: [makeLine(1, only('edit'), { packBuffer: waiting ? { edit: waiting } : {} })],
            stacks: stock ? [plain('edit', stock)] : [],
        });

    test('one thing goes to a shelf where something waits, and the last one makes the pack', () => {
        const one = packByHand(packer(8, 2), place, 'edit');
        expect(one.state.lines[0]!.packBuffer).toEqual({ edit: 9 });
        expect(one.state.stacks).toEqual([plain('edit', 1)]);
        const full = packByHand(one.state, place, 'edit');
        expect(full.state.lines[0]!.packBuffer).toEqual({});
        expect(full.state.stacks).toEqual([{ type: 'edit', scanned: false, packed: true, count: 1 }]);
        expect(full.steps[0]).toMatchObject({ did: 'pack', goods: { type: 'edit', packed: true } });
    });

    test('a shelf is not started by hand, and needs the same goods in stock', () => {
        const empty = packer(0, 2);
        expect(packByHand(empty, place, 'edit').state).toBe(empty);
        expect(() => packByHand(packer(3, 0), place, 'edit')).toThrow('NOT_ENOUGH_STOCK');
        expect(() => packByHand(packer(3, 2), { line: 1, slot: 2 }, 'edit')).toThrow('MACHINE_NOT_FOUND');
    });
});
