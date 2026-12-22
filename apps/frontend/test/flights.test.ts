import { expect, test } from 'bun:test';
import { findFlights, FLIGHT_MS, flightAt, type Placed } from '../src/widgets/warehouse-scene/lib/flights';

const box = (zone: string, index: number, kind = 'edit'): Placed => ({ zone, kind, index, x: index * 10, y: 5 });
const nowhere = () => null;

test('a box that moved flies from the place it has left', () => {
    const flights = findFlights([box('shelf', 0), box('shelf', 1)], [box('shelf', 0), box('truck', 0)], 100, nowhere);
    expect(flights).toMatchObject([{ zone: 'truck', index: 0, from: { x: 10, y: 5 }, start: 100 }]);
});

test('a box of another kind does not count, and nothing flies when nothing has changed', () => {
    const before = [box('shelf', 0), box('shelf', 1, 'big_edit')];
    expect(findFlights(before, before, 0, nowhere)).toEqual([]);
    expect(findFlights(before, [box('shelf', 0), box('shelf', 1, 'big_edit'), box('truck', 0, 'ai_news')], 0, nowhere)).toEqual([]);
});

test('a full shelf looks the same after a move, so the box flies from the shelf anyway', () => {
    const [flight] = findFlights([box('shelf', 0)], [box('shelf', 0), box('truck', 0)], 0, () => ({ x: 7, y: 7 }));
    expect(flight?.from).toEqual({ x: 7, y: 7 });
});

test('a big load is not a long queue in the air', () => {
    const truck = Array.from({ length: 200 }, (_, index) => box('truck', index));
    const flights = findFlights([], truck, 0, () => ({ x: 0, y: 0 }));
    expect(flights.length).toBeLessThan(30);
    expect(flights.at(-1)!.start + FLIGHT_MS).toBeLessThan(1500);
});

test('a flight waits, goes in an arc and lands', () => {
    const flight = { zone: 'truck', index: 0, from: { x: 0, y: 0 }, start: 50 };
    const to = { x: 100, y: 0 };
    expect(flightAt(flight, to, 0)).toEqual({ x: 0, y: 0, hasStarted: false });
    const middle = flightAt(flight, to, 50 + FLIGHT_MS / 2)!;
    expect(middle.x).toBe(50);
    expect(middle.y).toBeLessThan(-10);
    expect(flightAt(flight, to, 50 + FLIGHT_MS)).toBeNull();
});
