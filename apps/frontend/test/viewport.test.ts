import { expect, test } from 'bun:test';
import { fitViewport, layoutKey } from '../src/shared/lib/pixi/viewport';

test.each([
    [1440, 900, 2],
    [1920, 1080, 1],
    [1366, 768, 1.25],
    [500, 300, 1],
    [390, 664, 3],
    [412, 760, 2.625],
    [844, 340, 3],
])('%i×%i at %d: whole screen pixels, and the scene covers the window', (width, height, ratio) => {
    const view = fitViewport(width, height, ratio);
    expect(view.unit * ratio).toBeCloseTo(Math.round(view.unit * ratio), 9);
    expect(view.unit * ratio).toBeGreaterThanOrEqual(1);
    expect(view.width * view.unit).toBeGreaterThanOrEqual(width);
    expect(view.height * view.unit).toBeGreaterThanOrEqual(height);
});

test.each([
    [390, 664, 'portrait'],
    [844, 340, 'landscape'],
    [768, 1024, null],
    [1366, 768, null],
] as const)('%i×%i is laid out as %p', (width, height, phone) => {
    expect(fitViewport(width, height, 1).phone).toBe(phone);
});

test('a phone held upright shows the whole width of the factory', () => {
    for (const [width, ratio] of [[360, 3], [375, 2], [390, 3], [412, 2.625], [430, 3]] as const)
        expect(fitViewport(width, 700, ratio).width).toBeGreaterThanOrEqual(356);
});

test('the scene is built again when the size of its pixels moves things to other places', () => {
    const keyOf = (width: number, height: number, ratio: number) => layoutKey(fitViewport(width, height, ratio));
    expect(keyOf(1024, 768, 1)).not.toBe(keyOf(1440, 900, 1));
    expect(keyOf(1024, 768, 1)).toBe(keyOf(1100, 768, 1));
    expect(keyOf(1440, 900, 1)).toBe(keyOf(1920, 1080, 1));
});
