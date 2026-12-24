import { expect, test } from 'bun:test';
import { createRandom } from '../src/shared/lib/random';

const take = (seed: number) => Array.from({ length: 200 }, createRandom(seed));

test.each([-1, -392, -5_000_000_000])('a seed below zero (%i) gives numbers from 0 to 1', (seed) => {
    for (const number of take(seed)) {
        expect(number).toBeGreaterThanOrEqual(0);
        expect(number).toBeLessThan(1);
    }
    expect(take(seed)).toEqual(take(seed));
});

test('the pictures and sounds with a usual seed stay the same', () => {
    expect(createRandom(5)()).toBe((5 * 48271) / 2147483647);
});
