import { describe, expect, test } from 'bun:test';
import type { SafeItem } from '@my-app/types';
import { SAFE_PLACES } from './balance';
import { hangUp, takeDown } from './museum';
import { makeFactory, START } from './testing';

const item = (eventId: number): SafeItem => ({ eventId, type: 'rocket_launch', caughtAt: START + eventId });
const full = makeFactory({ safe: Array.from({ length: SAFE_PLACES }, (_, index) => item(index + 1)) });

describe('museum', () => {
    test('a box from the safe goes on the wall, brings no money and leaves its place free', () => {
        const next = hangUp(full, 2);
        expect(next.safe.map(({ eventId }) => eventId)).toEqual([1, 3]);
        expect({ ...next, safe: full.safe }).toEqual(full);
        expect(() => hangUp(next, 2)).toThrow('NOT_IN_SAFE');
    });

    test('it comes back to the safe as it was, if there is a place', () => {
        expect(takeDown(hangUp(full, 2), item(2))).toEqual(full);
        expect(() => takeDown(full, item(9))).toThrow('SAFE_FULL');
    });
});
