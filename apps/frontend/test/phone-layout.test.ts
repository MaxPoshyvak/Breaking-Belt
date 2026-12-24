import { describe, expect, test } from 'bun:test';
import { fitViewport } from '../src/shared/lib/pixi/viewport';
import { factoryLayout, MACHINE } from '../src/widgets/factory-scene/lib/layout';
import {
    MARKET,
    SAFE,
    SORTER,
    STAND,
    TRUCK,
    VAN,
    warehouseLayout,
    WORKBENCH,
} from '../src/widgets/warehouse-scene/lib/layout';

const upright = [
    [360, 640, 3],
    [360, 800, 2],
    [375, 553, 2],
    [390, 664, 3],
    [412, 760, 2.625],
    [430, 740, 3],
] as const;

describe.each(upright)('phone %i×%i at %d', (width, height, ratio) => {
    const view = fitViewport(width, height, ratio);

    test('three machines stand side by side on the screen', () => {
        const { left, machineX } = factoryLayout(view);
        expect(machineX(2)).toBeGreaterThanOrEqual(machineX(1) + MACHINE.width);
        expect(machineX(3)).toBeGreaterThanOrEqual(machineX(2) + MACHINE.width);
        expect(machineX(3) + MACHINE.width).toBeLessThanOrEqual(left + view.width);
    });

    test('things in the warehouse are on the screen and do not cover each other', () => {
        const layout = warehouseLayout(view);
        const things = [
            { ...layout.safe, ...SAFE },
            { ...layout.workbench, ...WORKBENCH },
            { ...layout.stand, ...STAND },
            { ...layout.sorter, ...SORTER },
            { ...layout.truck, ...TRUCK },
            { ...layout.market, ...MARKET },
            { ...layout.van, ...VAN },
        ];
        for (const [index, a] of things.entries()) {
            expect(a.x).toBeGreaterThanOrEqual(0);
            expect(a.x + a.width).toBeLessThanOrEqual(view.width);
            expect(a.y + a.height).toBeLessThanOrEqual(layout.height);
            for (const b of things.slice(index + 1))
                expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
        }
    });
});

test.each([
    [1024, 768, 1],
    [1180, 720, 1],
    [960, 640, 2],
])('small window %i×%i at %d: the buttons of the warehouse cover nothing', (width, height, ratio) => {
    const view = fitViewport(width, height, ratio);
    const layout = warehouseLayout(view);
    const toArt = (px: number) => px / view.unit;
    // The buttons are 40 CSS pixels high, and the two rows under the truck have a gap.
    for (const { y } of [layout.safe, layout.workbench, layout.stand, layout.forklift, layout.tree])
        expect(y).toBeGreaterThanOrEqual(layout.amount.y + toArt(40) - 4);
    expect(layout.market.y).toBeGreaterThanOrEqual(layout.truckButtons.y + toArt(88));
    expect(layout.van.y).toBeGreaterThanOrEqual(layout.marketButtons.y + toArt(40));
    expect(toArt(320)).toBeLessThanOrEqual(view.width - layout.marketButtons.x);
});

test('on a big screen everything stands where it stood before phones', () => {
    const view = fitViewport(1440, 900, 2);
    const { left, top, bottom, machineX } = factoryLayout(view);
    expect({ left, top, bottom, machines: [1, 2, 3].map(machineX) }).toEqual({ left: 0, top: 0, bottom: 0, machines: [241, 349, 457] });
    const { isTall, safe, truck, sorter } = warehouseLayout(view);
    expect({ isTall, safe, truck, sorter }).toEqual({
        isTall: false,
        safe: { x: 18, y: 236 },
        truck: { x: 414, y: 58 },
        sorter: { x: 326, y: 286 },
    });
});
