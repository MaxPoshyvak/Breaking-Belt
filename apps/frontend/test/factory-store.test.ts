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
