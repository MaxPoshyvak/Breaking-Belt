import { describe, expect, test } from 'bun:test';
import { factoryLayout, lineY } from '../src/widgets/factory-scene/lib/layout';
import { fitViewport } from '../src/shared/lib/pixi/viewport';
import { moveTargets, type MoveTarget } from '../src/widgets/factory-scene/lib/move-targets';

const { machineX } = factoryLayout(fitViewport(1440, 900, 2));

const lineUnder = (targets: MoveTarget[], y: number) =>
    targets.filter(({ top, height }) => y >= top && y < top + height).map(({ place }) => place.line);

describe('where a carried machine can be put down', () => {
    test('places of a combiner that share a line never overlap', () => {
        const targets = moveTargets('combiner', [1, 2, 3, 4, 5, 6, 7].map((line) => ({ line, slot: 1 })), machineX);
        for (let y = lineY(1) - 20; y < lineY(8) + 20; y++) expect(lineUnder(targets, y)).toHaveLength(1);
        expect(lineUnder(targets, lineY(2) - 5)).toEqual([1]);
        expect(lineUnder(targets, lineY(2) + 5)).toEqual([2]);
    });

    test('a combiner with one free place takes both lines whole', () => {
        const targets = moveTargets('combiner', [{ line: 1, slot: 1 }, { line: 2, slot: 3 }], machineX);
        expect(lineUnder(targets.slice(0, 1), lineY(2) + 15)).toEqual([1]);
    });

    test('other machines take one line', () => {
        const targets = moveTargets('scanner', [{ line: 1, slot: 1 }, { line: 2, slot: 1 }], machineX);
        expect(lineUnder(targets, lineY(1))).toEqual([1]);
        expect(lineUnder(targets, lineY(2))).toEqual([2]);
    });
});
