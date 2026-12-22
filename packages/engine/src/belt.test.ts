import { expect, test } from 'bun:test';
import { WIKIPEDIA_MIX } from './balance';
import { slotPosition, slotStart, slotTime } from './belt';

const MINUTE = Date.UTC(2026, 11, 22, 12, 30);

test('a minute has 30 slots and each one maps back to its own time', () => {
    const slots = new Set<number>();
    for (let time = MINUTE; time < MINUTE + 60_000; time += 500) {
        const position = slotPosition(time);
        slots.add(position.slot);
        expect(position.minute).toBe(MINUTE);
        expect(slotTime(position)).toBe(slotStart(time));
    }
    expect([...slots]).toEqual(Array.from({ length: 30 }, (_, i) => i));
});

test('the last millisecond of a minute still belongs to it', () => {
    expect(slotPosition(MINUTE + 59_999)).toEqual({ minute: MINUTE, slot: 29 });
    expect(slotPosition(MINUTE + 60_000)).toEqual({ minute: MINUTE + 60_000, slot: 0 });
});

test('the Wikipedia mix adds up to one', () => {
    expect(Object.values(WIKIPEDIA_MIX).reduce((sum, share) => sum + share, 0)).toBeCloseTo(1);
});
