import { describe, expect, test } from 'bun:test';
import { EVENT_TYPES, type EventType, type FactoryState, type LineFilter } from '@my-app/types';
import { ARM, PACKER, SAFE_PLACES, WAREHOUSE } from './balance';
import { SLOT_MS } from './belt';
import { typesOf, type KeywordMatches } from './filter';
import { areLinesStopped, armPerMinute, BeltPart, lineDelayMs, MAX_LINES, settle } from './settle';
import { createRandom, makeBelt, makeFactory, makeLine, randomMachines, START } from './testing';
import { travel } from './travel';
import { countSlots, isLineStopped } from './warehouse';

const WIKI: LineFilter = { kind: 'source', source: 'wikipedia' };
const AI: LineFilter = { kind: 'source', source: 'ai' };
const EDITS: LineFilter = { kind: 'type', type: 'edit' };
const NONE: KeywordMatches = new Map();
const HOUR = 3_600_000;
const full = { stacks: [{ type: 'hot_topic', scanned: false, packed: false, count: WAREHOUSE.slots[0] }] } satisfies Partial<FactoryState>;
const fill = (type: EventType, slots: number) => makeBelt(Array.from({ length: slots }, () => type));
/** Late enough for every box of the belt to pass every line. */
const after = (slots: number) => START + slots * SLOT_MS + HOUR;

describe('arms', () => {
    test.each(ARM.perMinute.map((rate, index) => [rate, index + 1]))('%d boxes a minute on average', (rate, armLevel) => {
        const state = makeFactory({ warehouseLevel: 5, lines: [makeLine(1, WIKI, { armLevel })] });
        const belt = fill('edit', HOUR / SLOT_MS);
        // The first box reaches the arm after the way up from the lowest line.
        const { catches } = settle(state, belt, NONE, START + lineDelayMs(1) + HOUR - 1);
        expect(armPerMinute(armLevel)).toBe(rate);
        expect(Math.abs(catches.length - Math.min(rate * 60, WAREHOUSE.slots[4]))).toBeLessThanOrEqual(1);
    });

    test('a pause does not save up boxes for later', () => {
        const belt = makeBelt([...Array.from({ length: 30 }, () => null), ...Array.from({ length: 5 }, () => 'edit' as const)]);
        const { catches } = settle(makeFactory({ lines: [makeLine(1, WIKI)] }), belt, NONE, after(36));
        expect(catches).toHaveLength(1);
    });

    test('a box is taken at the moment it passes the arm', () => {
        const belt = fill('edit', 1);
        const at = START + lineDelayMs(1);
        const state = makeFactory({ lines: [makeLine(1, WIKI)] });
        expect(settle(state, belt, NONE, at - 1).catches).toEqual([]);
        expect(settle(state, belt, NONE, at).catches).toMatchObject([{ slotAt: START, at, line: 1, to: 'warehouse' }]);
    });
});

describe('lines and filters', () => {
    test('the lowest matching line gets the box, the next one takes what is left', () => {
        const state = makeFactory({ lines: [makeLine(1, WIKI), makeLine(2, AI), makeLine(3, WIKI)] });
        const belt = makeBelt(['edit', 'edit'], START + SLOT_MS);
        const { catches } = settle(state, belt, NONE, after(2));
        expect(catches.map(({ eventId, line }) => [eventId, line])).toEqual([[1, 3], [2, 1]]);
    });

    test.each<[LineFilter, EventType[]]>([
        [WIKI, ['edit', 'big_edit', 'new_article', 'hot_topic']],
        [AI, ['ai_news', 'ai_release']],
        [{ kind: 'source', source: 'earth' }, ['earthquake', 'rocket_launch']],
        [EDITS, ['edit']],
        [{ kind: 'type', type: 'earthquake' }, ['earthquake', 'rocket_launch']],
        [{ kind: 'custom', types: ['edit', 'ai_news'], keywords: [] }, ['edit', 'ai_news', 'ai_release']],
    ])('%j lets through %j', (filter, expected) => {
        const taken = EVENT_TYPES.filter((type) => {
            const belt = makeBelt([type]);
            return settle(makeFactory({ lines: [makeLine(1, filter)] }), belt, NONE, after(1)).catches.length > 0;
        });
        expect(taken).toEqual(expected);
    });

    test('with keywords only matching boxes are taken', () => {
        const filter: LineFilter = { kind: 'custom', types: ['edit'], keywords: ['prague'] };
        const state = makeFactory({ lines: [makeLine(1, filter)] });
        const { catches } = settle(state, fill('edit', 5), new Map([[1, new Set([4])]]), after(5));
        expect(catches.map(({ eventId }) => eventId)).toEqual([4]);
    });

    test('a change of filter works for boxes that have not reached the arm yet', () => {
        const belt = makeBelt(['edit']);
        const before = settle(makeFactory({ lines: [makeLine(1, AI)] }), belt, NONE, START + SLOT_MS).state;
        const changed = { ...before, lines: [makeLine(1, WIKI)] };
        expect(settle(changed, belt, NONE, after(1)).catches).toHaveLength(1);
    });
});

describe('rare boxes', () => {
    test('they ignore cooldown, type and keywords, and go to the lowest line with their source', () => {
        const filter: LineFilter = { kind: 'custom', types: ['ai_news'], keywords: ['nothing'] };
        const state = makeFactory({
            lines: [makeLine(1, AI), makeLine(2, filter, { armReadyAt: START + HOUR }), makeLine(3, WIKI)],
        });
        const { state: end, catches } = settle(state, makeBelt(['ai_release', 'ai_release']), NONE, after(2));
        expect(catches.map(({ line, to }) => [line, to])).toEqual([[2, 'safe'], [2, 'safe']]);
        expect(end.lines[1]!.armReadyAt).toBe(START + HOUR);
    });

    test('first the safe, then the warehouse, then the fire', () => {
        const rares = fill('ai_release', SAFE_PLACES + 2);
        const almostFull = [{ ...full.stacks[0]!, count: WAREHOUSE.slots[0] - 1 }];
        const { state, catches } = settle(
            makeFactory({ lines: [makeLine(1, AI)], stacks: almostFull }),
            rares,
            NONE,
            after(SAFE_PLACES + 2),
        );
        expect(catches.map(({ to }) => to)).toEqual(['safe', 'safe', 'safe', 'warehouse']);
        expect(state.safe.map(({ eventId }) => eventId)).toEqual([1, 2, 3]);
        expect(countSlots(state.stacks)).toBe(WAREHOUSE.slots[0]);
    });

    test('a full warehouse does not stop the safe, and the packer is skipped', () => {
        const state = makeFactory({
            ...full,
            lines: [makeLine(1, AI)],
            machines: [{ kind: 'packer', line: 1, slot: 1 }],
        });
        const end = settle(state, makeBelt(['ai_release']), NONE, after(1)).state;
        expect(end.safe).toHaveLength(1);
        expect(end.lines[0]!.packBuffer).toEqual({});
    });
});

describe('warehouse and packer', () => {
    const packer = [{ kind: 'packer', line: 1, slot: 2 }] satisfies FactoryState['machines'];

    test('a full warehouse stops the line', () => {
        const state = makeFactory({ ...full, lines: [makeLine(1, WIKI)] });
        expect(isLineStopped(state, state.lines[0]!)).toBe(true);
        const end = settle(state, fill('edit', 100), NONE, after(100));
        expect(end.catches).toEqual([]);
        expect(end.state.stacks).toEqual(full.stacks);
    });

    test('ten boxes of one type become a pack that takes one slot', () => {
        const state = makeFactory({ lines: [makeLine(1, EDITS)], machines: packer });
        const { state: end, catches } = settle(state, fill('edit', 600), NONE, after(600));
        const packs = Math.floor(catches.length / PACKER.boxes);
        expect(packs).toBeGreaterThan(3);
        expect(end.stacks).toEqual([{ type: 'edit', scanned: false, packed: true, count: packs }]);
        expect(end.lines[0]!.packBuffer.edit ?? 0).toBe(catches.length % PACKER.boxes);
        expect(catches[PACKER.boxes - 1]!.stored).toEqual({ type: 'edit', scanned: false, packed: true });
        expect(catches[0]).toMatchObject({ to: 'machine', stored: null, steps: [{ did: 'buffer', line: 1, slot: 2 }] });
    });

    test('types wait for the packer apart from each other', () => {
        const state = makeFactory({ lines: [makeLine(1, WIKI)], machines: packer });
        const belt = makeBelt(Array.from({ length: 120 }, (_, i) => (Math.floor(i / 6) % 2 ? 'edit' : 'big_edit')));
        const { state: end, catches } = settle(state, belt, NONE, after(120));
        const packed = countSlots(end.stacks) * PACKER.boxes;
        const waiting = Object.values(end.lines[0]!.packBuffer).reduce((sum, count) => sum + count, 0);
        expect(packed + waiting).toBe(catches.length);
    });

    test('without a free slot the line stops at 9 boxes in the buffer', () => {
        const state = makeFactory({ ...full, lines: [makeLine(1, EDITS)], machines: packer });
        const end = settle(state, fill('edit', 300), NONE, after(300)).state;
        expect(end.lines[0]!.packBuffer).toEqual({ edit: PACKER.boxes - 1 });
        expect(end.stacks).toEqual(full.stacks);
        expect(isLineStopped(end, end.lines[0]!)).toBe(true);
    });
});

test('a line that only a busy scanner could help is stopped, because nothing makes the scanner busy again', () => {
    const state = makeFactory({
        ...full,
        lines: [makeLine(1, EDITS, { packBuffer: { 'edit:scanned': PACKER.boxes - 1 } })],
        machines: [{ kind: 'scanner', line: 1, slot: 1, readyAt: START - 1, speedLevel: 1 }, { kind: 'packer', line: 1, slot: 2 }],
    });
    expect(areLinesStopped(state)).toBe(true);
    const busy = { ...state, machines: [{ kind: 'scanner' as const, line: 1, slot: 1, readyAt: START + 1, speedLevel: 1 }, state.machines[1]!] };
    expect(areLinesStopped(busy)).toBe(false);
});

describe('BeltPart', () => {
    test('works like a map, and leaves out what is outside of it', () => {
        const boxes = [...fill('edit', 5), [START + 5 * SLOT_MS, { type: 'ai_release', eventId: 9 }]] as const;
        const part = new BeltPart(START + SLOT_MS, START + 5 * SLOT_MS);
        for (const [slotAt, { type, eventId }] of boxes) part.set(slotAt, type, eventId);
        expect([...part]).toEqual(boxes.slice(1).map(([slotAt, box]) => [slotAt, box]));
        expect([part.get(START), part.get(START + 6 * SLOT_MS)]).toEqual([undefined, undefined]);
        part.keep((type) => type === 'ai_release');
        expect([...part]).toEqual([[START + 5 * SLOT_MS, { type: 'ai_release', eventId: 9 }]]);
    });
});

describe('a long absence', () => {
    const week = Array.from({ length: 20_000 }, (_, i): EventType => (i % 4000 === 3999 ? 'ai_release' : i % 3 ? 'edit' : 'ai_news'));
    const lines = [makeLine(1, AI, { armLevel: 5 }), makeLine(2, EDITS), makeLine(3, WIKI)];
    const machines = [{ kind: 'packer', line: 2, slot: 1 }] satisfies FactoryState['machines'];

    test('once all lines stop, ordinary boxes change nothing and rare ones are still taken', () => {
        const start = makeFactory({ lines, machines });
        const end = after(week.length);
        const { state, catches } = settle(start, makeBelt(week), NONE, end);
        expect(state.lines.every((line) => isLineStopped(state, line))).toBe(true);
        expect(state.lines[1]!.packBuffer).toEqual({ edit: PACKER.boxes - 1 });
        expect(countSlots(state.stacks)).toBe(WAREHOUSE.slots[0]);
        expect(state.safe.map(({ eventId }) => eventId)).toEqual([4000, 8000, 12_000]);

        const lastOrdinary = catches.filter(({ type }) => type !== 'ai_release').at(-1)!;
        expect(lastOrdinary.eventId).toBeLessThan(4000);
        const rareAfterThat = week.map((type, i) => (i < 3999 || type === 'ai_release' ? type : null));
        expect(settle(start, makeBelt(rareAfterThat), NONE, end)).toEqual({ state, catches });
    });

    test('a line with a packer goes on in a full warehouse until its buffer is full', () => {
        const start = makeFactory({ ...full, lines, machines });
        const { catches } = settle(start, makeBelt(week), NONE, after(week.length));
        expect(catches.filter(({ to }) => to === 'machine')).toHaveLength(PACKER.boxes - 1);
    });

    test('the lowest line with the right source gets a rare box after the stop too', () => {
        const start = makeFactory({ ...full, lines: [makeLine(1, AI), makeLine(2, AI), makeLine(3, WIKI)] });
        const { catches } = settle(start, makeBelt(week), NONE, after(week.length));
        expect(catches.map(({ line, to, eventId }) => [line, to, eventId])).toEqual([
            [2, 'safe', 4000],
            [2, 'safe', 8000],
            [2, 'safe', 12_000],
        ]);
    });
});

describe('time', () => {
    test('nothing older than 7 days is looked at', () => {
        const day = 24 * HOUR;
        const state = makeFactory({ lines: [makeLine(1, WIKI)] });
        const { catches } = settle(state, makeBelt(['edit']), NONE, START + 8 * day);
        expect(catches).toEqual([]);
    });

    test('going back in time changes nothing', () => {
        const state = makeFactory();
        expect(settle(state, fill('edit', 5), NONE, START - 1)).toEqual({ state, catches: [] });
    });

    test('A to C gives the same as A to B and then B to C', () => {
        let stops = 0;
        for (let seed = 1; seed <= 400; seed++) {
            const random = createRandom(seed);
            const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
            const slots = 900;
            const belt = makeBelt(
                Array.from({ length: slots }, () =>
                    random() < 0.1 ? null : random() < 0.02 ? 'ai_release' : pick(EVENT_TYPES.slice(0, 5)),
                ),
            );
            const filters: LineFilter[] = [
                WIKI,
                AI,
                EDITS,
                { kind: 'type', type: 'ai_news' },
                { kind: 'custom', types: ['big_edit', 'ai_news'], keywords: ['x'] },
                { kind: 'custom', types: ['edit', 'new_article', 'hot_topic'], keywords: [] },
            ];
            const lines = Array.from({ length: 1 + Math.floor(random() * MAX_LINES) }, (_, i) =>
                makeLine(i + 1, pick(filters), { armLevel: 1 + Math.floor(random() * 5) }),
            );
            const matches: KeywordMatches = new Map(
                lines.map(({ position }) => [
                    position,
                    new Set([...belt.values()].map(({ eventId }) => eventId).filter(() => random() < 0.5)),
                ]),
            );
            const start = makeFactory({
                lines,
                machines: randomMachines(random, lines.length),
                stacks: random() < 0.5 ? [{ type: 'edit', scanned: false, packed: false, count: 60 + Math.floor(random() * 40) }] : [],
            });
            const end = START + slots * SLOT_MS + 20_000;
            const once = settle(start, belt, matches, end);

            let state = start;
            const catches = [];
            for (let at = START; at < end; ) {
                at = Math.min(end, at + Math.floor(random() * random() * 400_000));
                const part = settle(state, belt, matches, at);
                state = part.state;
                catches.push(...part.catches);
            }
            expect(state, `seed ${seed}`).toEqual(once.state);
            // `settle` does not look at ordinary boxes after a stop, so nothing may fit any more, at any time.
            if (areLinesStopped(state)) {
                const tries = state.lines.flatMap(({ position, filter }) =>
                    [end, end + HOUR].flatMap((at) => typesOf(filter).map((type) => travel(state, position, type, at))),
                );
                expect(tries.filter(Boolean), `seed ${seed}`).toEqual([]);
                stops++;
            }
            expect(catches, `seed ${seed}`).toEqual(once.catches);
        }
        expect(stops).toBeGreaterThan(10);
    }, 60_000);
});
