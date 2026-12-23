import { expect, test } from 'bun:test';
import { WIKIPEDIA_MIX } from './balance';
import { slotPosition, slotStart, slotTime } from './belt';

const MINUTE = Date.UTC(2026, 11, 22, 12, 30);

test('a minute has 60 slots and each one maps back to its own time', () => {
    const slots = new Set<number>();
    for (let time = MINUTE; time < MINUTE + 60_000; time += 250) {
        const position = slotPosition(time);
        slots.add(position.slot);
        expect(position.minute).toBe(MINUTE);
        expect(slotTime(position)).toBe(slotStart(time));
    }
    expect([...slots]).toEqual(Array.from({ length: 60 }, (_, i) => i));
});

test('the last millisecond of a minute still belongs to it', () => {
    expect(slotPosition(MINUTE + 59_999)).toEqual({ minute: MINUTE, slot: 59 });
    expect(slotPosition(MINUTE + 60_000)).toEqual({ minute: MINUTE + 60_000, slot: 0 });
});

test('a minute that was saved when the belt was slower keeps its own times', () => {
    expect(slotTime({ minute: MINUTE, slot: 29 }, 2)).toBe(MINUTE + 58_000);
    expect(slotTime({ minute: MINUTE, slot: 29 })).toBe(MINUTE + 29_000);
});

test('the Wikipedia mix adds up to one', () => {
    expect(Object.values(WIKIPEDIA_MIX).reduce((sum, share) => sum + share, 0)).toBeCloseTo(1);
});
