import { expect, test } from 'bun:test';
import { BELT_LEAD_MS } from '@my-app/engine';
import type { BeltSlot } from '@my-app/types';
import { BeltTimeline } from '../src/entities/belt-event/model/belt-timeline';
import { slotY } from '../src/widgets/factory-scene/lib/layout';

const START = Date.UTC(2026, 11, 22, 12);
const slot = (seconds: number): BeltSlot => ({
    slotAt: START + seconds * 1000,
    box: { eventId: seconds + 1, type: 'edit', title: `box ${seconds}` },
});
const seen = (timeline: BeltTimeline, clock: number) =>
    timeline.list().map(({ eventId, slotAt }) => [eventId, slotY(slotAt, timeline.now(clock)!)]);

test('two browsers with different clocks draw the same picture', () => {
    const right = new BeltTimeline();
    const fast = new BeltTimeline();
    const hour = 3_600_000;
    for (const [timeline, wrong] of [[right, 0], [fast, hour]] as const) {
        timeline.addRecent({ now: START + 10_000, slots: [slot(4), slot(6)] }, START + 10_000 + wrong);
        timeline.addSlot(slot(10), START + 10_100 + wrong);
    }
    expect(seen(fast, START + 12_000 + hour)).toEqual(seen(right, START + 12_000));
});

test('a gap is filled, nothing is doubled, and the order is kept', () => {
    const timeline = new BeltTimeline();
    timeline.addSlot(slot(0), START);
    timeline.addSlot(slot(8), START + 8000);
    timeline.addRecent({ now: START + 8500, slots: [slot(0), slot(2), slot(4), slot(8)] }, START + 8500);
    expect(timeline.list().map(({ eventId }) => eventId)).toEqual([1, 3, 5, 9]);
});

test('an empty slot adds no box but keeps the clock going', () => {
    const timeline = new BeltTimeline();
    expect(timeline.now(START)).toBeNull();
    timeline.addSlot({ slotAt: START, box: null }, START + 50);
    expect(timeline.list()).toEqual([]);
    expect(timeline.now(START + 5050)).toBe(START + 5000 - BELT_LEAD_MS);
});

test('boxes are kept until the factory does not need them', () => {
    const timeline = new BeltTimeline();
    timeline.addSlot(slot(0), START);
    timeline.addSlot(slot(200), START + 200_000);
    expect(timeline.list()).toHaveLength(2);
    timeline.forgetBefore(START + 1000);
    expect(timeline.list().map(({ eventId }) => eventId)).toEqual([201]);
});
