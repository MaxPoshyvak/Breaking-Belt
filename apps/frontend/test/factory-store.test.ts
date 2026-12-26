import { expect, test } from 'bun:test';
import { BASE_MULTIPLIERS, BELT_LEAD_MS, createStarterFactory, settle, SLOT_MS } from '@my-app/engine';
import type { BeltSlot, EventType, FactoryState } from '@my-app/types';
import { BeltTimeline } from '../src/entities/belt-event/model/belt-timeline';
import { FactoryStore } from '../src/entities/factory/model/factory-store';

const START = Date.UTC(2026, 11, 22, 12);
const MINUTE = 60_000;
/** This computer is wrong by an hour. It must not matter. */
const SKEW = 3_600_000;
const TYPES: EventType[] = ['edit', 'edit', 'big_edit', 'edit', 'ai_news', 'new_article', 'hot_topic'];

const belt = (until: number): BeltSlot[] => {
    const slots: BeltSlot[] = [];
    for (let slotAt = START - MINUTE; slotAt <= until; slotAt += SLOT_MS) {
        const id = slots.length + 1;
        const type = TYPES[id % TYPES.length]!;
        slots.push({ slotAt, box: id % 5 === 0 ? null : { eventId: id, type, title: id % 3 ? 'Kyiv' : 'a map' } });
    }
    return slots;
};
const FACTORY: FactoryState = {
    ...createStarterFactory(START),
    lines: [
        ...createStarterFactory(START).lines,
        {
            position: 2,
            armLevel: 4,
            filterLevel: 3,
            filter: { kind: 'custom', types: ['edit', 'big_edit'], keywords: ['map'] },
            armReadyAt: START,
            packBuffer: {},
        },
    ],
    machines: [{ line: 2, slot: 1, kind: 'packer' }],
};
/** What the server calculates from its own history. */
const onServer = (until: number) => {
    const boxes = new Map(belt(until).flatMap(({ slotAt, box }) => (box ? [[slotAt, box] as const] : [])));
    const maps = new Set([...boxes.values()].filter(({ title }) => title === 'a map').map(({ eventId }) => eventId));
    return settle(FACTORY, boxes, new Map([[2, maps]]), until).state;
};
const view = { factory: FACTORY, multipliers: BASE_MULTIPLIERS, safeDetails: [], away: null };

const open = () => {
    const timeline = new BeltTimeline();
    timeline.addRecent({ now: START, slots: belt(START + BELT_LEAD_MS) }, START + SKEW);
    const store = new FactoryStore(timeline);
    store.applyServer(view, START + SKEW);
    return { timeline, store };
};

test('between two answers the page counts exactly what the server counts', () => {
    const { timeline, store } = open();
    for (let now = START; now <= START + 3 * MINUTE; now += SLOT_MS) {
        timeline.addSlot(belt(now + BELT_LEAD_MS).at(-1)!, now + SKEW);
        store.advance(now + SKEW);
    }
    expect(store.getSnapshot()!.factory).toEqual(onServer(START + 3 * MINUTE));
});

test('a tab that slept catches up without counting the gap as empty', () => {
    const { timeline, store } = open();
    const now = START + 3 * MINUTE;
    // The page wakes up, but the belt has not come yet.
    store.advance(now + SKEW);
    expect(store.getSnapshot()!.factory.settledAt).toBeLessThanOrEqual(START + BELT_LEAD_MS);
    timeline.addRecent({ now, slots: belt(now + BELT_LEAD_MS) }, now + SKEW);
    store.advance(now + SKEW);
    expect(store.getSnapshot()!.factory).toEqual(onServer(now));
});

test('an answer older than the last one changes nothing', () => {
    const { store } = open();
    const newer = { ...view, factory: { ...FACTORY, moneyCents: 500, settledAt: START + 1000 } };
    store.applyServer(newer, START + 1000 + SKEW);
    store.applyServer(view, START + 1000 + SKEW);
    expect(store.getSnapshot()!.factory.moneyCents).toBe(500);
});

test('a product made by hand waits until the window is closed, then rides out one after another', () => {
    const { store } = open();
    const factory: FactoryState = {
        ...FACTORY,
        machines: [{ kind: 'combiner', line: 1, slot: 1, recipe: 'digest', isFlipped: false, isOutputUp: false, trays: [10, 0] }],
        stacks: [{ type: 'big_edit', scanned: false, packed: false, count: 3 }],
    };
    store.applyServer({ ...view, factory }, START + SKEW);
    const place = { line: 1, slot: 1 };
    const agreed = store.prepareFeed(place, 1, START + SKEW);
    expect(store.handMade).toEqual([]);
    agreed();
    store.prepareFeed(place, 1, START + SKEW)();
    store.releaseHandMade(START + SKEW);
    const [first, second] = store.handMade;
    expect(first!.steps[0]).toMatchObject({ did: 'combine', line: 2, goods: { type: 'digest' } });
    expect(second!.at - first!.at).toBeGreaterThan(SLOT_MS);
    store.releaseHandMade(START + SKEW);
    expect(store.handMade).toHaveLength(2);
});

test('a part that only fills a tray brings nothing to the line', () => {
    const { store } = open();
    const factory: FactoryState = {
        ...FACTORY,
        machines: [{ kind: 'combiner', line: 1, slot: 1, recipe: 'digest', isFlipped: false, isOutputUp: false, trays: [0, 0] }],
        stacks: [{ type: 'big_edit', scanned: false, packed: false, count: 1 }],
    };
    store.applyServer({ ...view, factory }, START + SKEW);
    store.prepareFeed({ line: 1, slot: 1 }, 1, START + SKEW)();
    store.releaseHandMade(START + SKEW);
    expect(store.handMade).toEqual([]);
});
