import { expect, test } from 'bun:test';
import type { Step } from '@my-app/engine';
import type { GoodsType } from '@my-app/types';
import { isPressed, PACK_MS, pressDepth, seenInPacker, seenInTrays, workAt, type Pending, type Tray } from '../src/widgets/factory-scene/lib/work-motion';

const LONG = 60_000;

test('a box goes up into a machine and stays there until the others come', () => {
    for (const did of ['buffer', 'tray'] as const) {
        expect(workAt(did, 0)).toEqual({ lift: 0, isChanged: false, isDone: false });
        expect(workAt(did, 300).lift!).toBeGreaterThan(workAt(did, 100).lift!);
        expect(workAt(did, LONG)).toEqual({ lift: null, isChanged: false, isDone: false });
    }
});

test('a pack and a product come down to the belt, and then the work is done', () => {
    for (const did of ['pack', 'combine'] as const) {
        const heights: number[] = [];
        let ms = 0;
        for (; !workAt(did, ms).isDone; ms += 10) {
            const { lift, isChanged } = workAt(did, ms);
            if (isChanged) heights.push(lift!);
        }
        expect(ms).toBeLessThan(2_000);
        expect(heights[0]).toBeGreaterThan(15);
        expect(heights).toEqual(heights.toSorted((a, b) => b - a));
        expect(workAt(did, ms)).toEqual({ lift: 0, isChanged: true, isDone: true });
    }
});

test('the scanner stops a box on the belt and marks it while it stands there', () => {
    const works = Array.from({ length: 100 }, (_, index) => workAt('scan', index * 10));
    expect(works.every(({ lift }) => lift === 0)).toBe(true);
    expect(works.some(({ isChanged, isDone }) => isChanged && !isDone)).toBe(true);
    expect(works.at(-1)!.isDone).toBe(true);
});

test('the press touches the pack but never goes through it, and is up again when the work is done', () => {
    for (let ms = 0; ms < PACK_MS; ms += 10) {
        const { lift, isChanged } = workAt('pack', ms);
        if (isChanged && !isPressed(ms)) expect(pressDepth(ms) + lift!, `at ${ms} ms`).toBeGreaterThanOrEqual(15);
    }
    expect(pressDepth(0)).toBe(0);
    expect(pressDepth(PACK_MS)).toBeCloseTo(0);
});

const coming = (type: GoodsType, did: Step['did'], scanned = false): Pending => ({ did, goods: { type, scanned, packed: false } });

test('the number on the packer waits for the boxes that are still on the belt', () => {
    expect(seenInPacker({ edit: 5 }, [], 10)).toBe(5);
    expect(seenInPacker({ edit: 5 }, [coming('edit', 'buffer'), coming('edit', 'buffer')], 10)).toBe(3);
    // The factory has already made the pack and taken one box for the next one.
    expect(seenInPacker({ edit: 1 }, [coming('edit', 'pack'), coming('edit', 'buffer')], 10)).toBe(9);
    expect(seenInPacker({ edit: 0 }, [coming('edit', 'buffer'), coming('edit', 'pack')], 10)).toBe(8);
    expect(seenInPacker({ edit: 2, new_article: 4 }, [coming('new_article', 'buffer')], 10)).toBe(3);
    // Scanned ones wait apart.
    expect(seenInPacker({ edit: 5, 'edit:scanned': 2 }, [coming('edit', 'buffer', true)], 10)).toBe(5);
});

test('the numbers on the combiner wait for the boxes that are still on the belt', () => {
    const trays: Tray[] = [
        { type: 'edit', need: 3, has: 1 },
        { type: 'big_edit', need: 1, has: 0 },
    ];
    expect(seenInTrays(trays, [])).toEqual([1, 0]);
    expect(seenInTrays(trays, [coming('edit', 'tray')])).toEqual([0, 0]);
    // The product is counted already, but its last part still rides. Before it there were 3 edits and no big one.
    expect(seenInTrays(trays, [coming('big_edit', 'combine'), coming('edit', 'tray')])).toEqual([3, 0]);
});
