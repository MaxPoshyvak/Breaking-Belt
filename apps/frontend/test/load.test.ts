import { expect, test } from 'bun:test';
import { createStarterFactory } from '@my-app/engine';
import type { FactoryState } from '@my-app/types';
import { countIn, EMPTY_LOAD, keepInStock, loadSlots, setCount, setSafeItem, takeOut } from '../src/features/sell-boxes/model/load';

const EDIT = { type: 'edit', scanned: false, packed: false } as const;
const FACTORY: FactoryState = {
    ...createStarterFactory(0),
    stacks: [{ ...EDIT, count: 30 }],
    safe: [
        { eventId: 1, type: 'ai_release', caughtAt: 0 },
        { eventId: 2, type: 'ai_release', caughtAt: 0 },
    ],
};

test('a load takes no more than the stock and the places allow', () => {
    expect(countIn(setCount(EMPTY_LOAD, FACTORY, EDIT, 50, Infinity).stacks, EDIT)).toBe(30);
    expect(countIn(setCount(EMPTY_LOAD, FACTORY, EDIT, 50, 20).stacks, EDIT)).toBe(20);
    const full = setCount(EMPTY_LOAD, FACTORY, EDIT, 20, 20);
    expect(loadSlots(setSafeItem(full, 1, true, 20))).toBe(20);
});

test('the truck and the black market never share a box', () => {
    const truck = setSafeItem(setCount(EMPTY_LOAD, FACTORY, EDIT, 20, 20), 1, true, 21);
    const left = takeOut(FACTORY, truck);
    expect(countIn(left.stacks, EDIT)).toBe(10);
    expect(left.safe.map(({ eventId }) => eventId)).toEqual([2]);
    const market = setCount(EMPTY_LOAD, left, EDIT, 30, Infinity);
    expect(countIn(market.stacks, EDIT)).toBe(10);
    expect(takeOut(left, market).stacks).toEqual([]);
});

test('boxes that are sold elsewhere leave the load', () => {
    const load = setSafeItem(setCount(EMPTY_LOAD, FACTORY, EDIT, 20, 20), 1, true, 21);
    const after = { ...FACTORY, stacks: [{ ...EDIT, count: 5 }], safe: [] };
    expect(keepInStock(load, after)).toEqual({ stacks: [{ ...EDIT, count: 5 }], safeEventIds: [] });
});
