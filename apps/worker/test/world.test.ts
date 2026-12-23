import { expect, test } from 'bun:test';
import type { BeltSlot, EventType } from '@my-app/types';
import { BeltBuilder, type BeltStore } from '../src/world/belt';
import { isObscene } from '../src/world/blocklist';
import { DayCounters } from '../src/world/counters';
import { EventPool, type WaitingEvent } from '../src/world/pool';

const NOW = Date.UTC(2026, 11, 22, 12);
const event = (type: EventType, title: string = type, ageMs = 0): WaitingEvent => ({
    type,
    source: type.startsWith('ai') ? 'openai' : 'enwiki',
    title,
    url: 'https://en.wikipedia.org/wiki/Kyiv',
    occurredAt: new Date(NOW - ageMs),
    meta: {},
});

test('rare and valuable events go first', () => {
    const pool = new EventPool();
    for (const type of ['edit', 'earthquake', 'hot_topic', 'ai_news', 'rocket_launch', 'ai_release'] as const) pool.add(event(type), NOW);
    expect([1, 2, 3, 4, 5, 6, 7].map(() => pool.take(NOW)?.type)).toEqual([
        'ai_release', 'rocket_launch', 'ai_news', 'hot_topic', 'earthquake', 'edit', undefined,
    ]);
});

test('Wikipedia events follow the mix from the spec', () => {
    let seed = 1;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const pool = new EventPool(random);
    const counts: Partial<Record<EventType, number>> = {};
    const total = 10_000;
    for (let i = 0; i < total; i++) {
        for (const type of ['edit', 'big_edit', 'new_article'] as const) pool.add(event(type), NOW);
        const type = pool.take(NOW)!.type;
        counts[type] = (counts[type] ?? 0) + 1;
    }
    expect(counts.edit! / total).toBeCloseTo(0.63, 1);
    expect(counts.big_edit! / total).toBeCloseTo(0.21, 1);
    expect(counts.new_article! / total).toBeCloseTo(0.16, 1);
});

test('events replayed after a break do not get on the belt', () => {
    const pool = new EventPool();
    pool.add(event('edit', 'old', 10 * 60_000), NOW);
    expect(pool.take(NOW)).toBeNull();
    pool.add(event('edit', 'fresh'), NOW);
    expect(pool.take(NOW + 10 * 60_000)).toBeNull();
});

const beltWith = (placeBox: BeltStore['placeBox']) => {
    const pool = new EventPool();
    const published: BeltSlot[] = [];
    const belt = new BeltBuilder(pool, { placeBox }, async (slot) => void published.push(slot));
    return { pool, belt, published };
};

test('a slot is saved first and published after that; an empty slot is published empty', async () => {
    const saved: unknown[] = [];
    const { pool, belt, published } = beltWith(async (minute, slot) => {
        saved.push([minute.getTime(), slot, published.length]);
        return 42;
    });
    pool.add(event('edit', 'Kyiv'), NOW);
    await belt.fill(NOW + 6000);
    await belt.fill(NOW + 8000);
    expect(saved).toEqual([[NOW, 6, 0]]);
    expect(published).toEqual([
        { slotAt: NOW + 6000, box: { eventId: 42, type: 'edit', title: 'Kyiv' } },
        { slotAt: NOW + 8000, box: null },
    ]);
});

test('when the database fails the slot is empty and the event waits for the next one', async () => {
    let calls = 0;
    const { pool, belt, published } = beltWith(async () => {
        if (++calls === 1) throw new Error('down');
        return 1;
    });
    pool.add(event('ai_release', 'Claude'), NOW);
    await belt.fill(NOW);
    await belt.fill(NOW + 2000);
    expect(published.map(({ box }) => box?.title ?? null)).toEqual([null, 'Claude']);
});

test('a slot that another worker has filled is not published twice', async () => {
    const { pool, belt, published } = beltWith(async () => null);
    pool.add(event('edit'), NOW);
    await belt.fill(NOW);
    expect(published).toEqual([]);
});

test('counters add up per UTC day and survive a failed save', () => {
    const counters = new DayCounters();
    counters.add('edit', new Date('2026-12-22T23:59:59Z'));
    counters.add('edit', new Date('2026-12-23T00:00:00Z'));
    const taken = counters.take();
    counters.add('edit', new Date('2026-12-22T10:00:00Z'));
    counters.restore(taken);
    expect(counters.take().sort((a, b) => a.day.localeCompare(b.day))).toEqual([
        { type: 'edit', day: '2026-12-22', count: 2 },
        { type: 'edit', day: '2026-12-23', count: 1 },
    ]);
    expect(counters.take()).toEqual([]);
});

test('the blocklist looks at whole words', () => {
    for (const title of ['Fuck (film)', 'Пиздець', 'KURVA']) expect(isObscene(title)).toBe(true);
    for (const title of ['Scunthorpe', 'Dick Cheney', 'Wankel engine', 'Kut', 'Хустка', 'Assassin']) {
        expect(isObscene(title)).toBe(false);
    }
});
