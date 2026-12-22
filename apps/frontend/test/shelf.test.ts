import { expect, test } from 'bun:test';
import { shareShelf } from '../src/widgets/warehouse-scene/lib/shelf';

test('every kind is seen on a shelf, and the dearest get the rest of the places', () => {
    expect(shareShelf([0, 3, 0, 1], 5)).toEqual([0, 3, 0, 1]);
    expect(shareShelf([40, 8, 9, 100], 5)).toEqual([2, 1, 1, 1]);
    expect(shareShelf([0, 0, 0, 100], 10)).toEqual([0, 0, 0, 10]);
    expect(shareShelf([0, 0, 0, 0], 5)).toEqual([0, 0, 0, 0]);
});
