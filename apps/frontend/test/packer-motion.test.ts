import { expect, test } from 'bun:test';
import type { Catch } from '@my-app/engine';
import { boxInPacker, PACK_MS, pressDepth, seenInPacker } from '../src/widgets/factory-scene/lib/packer-motion';

test('a box goes up into the packer and stays there until the pack is full', () => {
    expect(boxInPacker(0, false)).toEqual({ lift: 0, isPack: false, isPressed: false });
    expect(boxInPacker(300, false)!.lift).toBeGreaterThan(boxInPacker(100, false)!.lift);
    expect(boxInPacker(PACK_MS, false)).toBeNull();
});

test('after the last box a pack comes down, and the press touches it but never goes through it', () => {
    const heights: number[] = [];
    for (let ms = 0; ms < PACK_MS; ms += 10) {
        const step = boxInPacker(ms, true)!;
        if (step.isPack) heights.push(step.lift);
        if (step.isPack && !step.isPressed) expect(pressDepth(ms) + step.lift, `at ${ms} ms`).toBeGreaterThanOrEqual(15);
    }
    expect(heights).toEqual(heights.toSorted((a, b) => b - a));
    expect(heights.at(-1)).toBe(0);
});

test('the press is up again when the work is done', () => {
    expect(pressDepth(0)).toBe(0);
    expect(pressDepth(PACK_MS)).toBeCloseTo(0);
});

test('the number on the packer waits for the boxes that are still on the belt', () => {
    const onTheWay = (type: Catch['type'], to: Catch['to']): Catch => ({ slotAt: 0, at: 0, line: 1, eventId: 1, type, to });
    expect(seenInPacker({ edit: 5 }, [], 10)).toBe(5);
    expect(seenInPacker({ edit: 5 }, [onTheWay('edit', 'buffer'), onTheWay('edit', 'buffer')], 10)).toBe(3);
    // The factory has already made the pack and taken one box for the next one.
    expect(seenInPacker({ edit: 1 }, [onTheWay('edit', 'pack'), onTheWay('edit', 'buffer')], 10)).toBe(9);
    expect(seenInPacker({ edit: 0 }, [onTheWay('edit', 'buffer'), onTheWay('edit', 'pack')], 10)).toBe(8);
    expect(seenInPacker({ edit: 2, new_article: 4 }, [onTheWay('new_article', 'buffer')], 10)).toBe(3);
});
