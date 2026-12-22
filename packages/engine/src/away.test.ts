import { expect, test } from 'bun:test';
import type { EventType } from '@my-app/types';
import { summarizeCatches, wasAway } from './away';
import { AWAY_MINUTES } from './balance';
import { BASE_MULTIPLIERS } from './prices';
import type { Catch } from './settle';
import { START } from './testing';

const caught = (type: EventType, to: Catch['to'], eventId = 1): Catch => ({ type, to, eventId, line: 1, slotAt: START, at: START });

test('a report counts every box and values what can be sold', () => {
    const catches = [
        caught('edit', 'warehouse'),
        caught('edit', 'buffer'),
        caught('edit', 'pack'),
        caught('ai_release', 'safe', 7),
        caught('ai_release', 'warehouse', 8),
    ];
    expect(summarizeCatches(catches, { ...BASE_MULTIPLIERS, ai_release: 500 })).toEqual({
        caught: 5,
        // One edit, a pack of ten with its 30%, two releases for half the price.
        valueCents: 200 + 2600 + 25_000 * 2,
        rare: [{ eventId: 7, type: 'ai_release' }, { eventId: 8, type: 'ai_release' }],
    });
});

test('nothing caught, nothing to tell', () => expect(summarizeCatches([], BASE_MULTIPLIERS)).toBeNull());

test('a short break is not an absence', () => {
    expect(wasAway(START, START + AWAY_MINUTES * 60_000 - 1)).toBe(false);
    expect(wasAway(START, START + AWAY_MINUTES * 60_000)).toBe(true);
});
