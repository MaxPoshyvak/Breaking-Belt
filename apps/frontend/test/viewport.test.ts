import { expect, test } from 'bun:test';
import { fitViewport } from '../src/shared/lib/pixi/viewport';

test.each([
    [1440, 900, 2],
    [1920, 1080, 1],
    [1366, 768, 1.25],
    [500, 300, 1],
])('%i×%i at %d: whole screen pixels, and the scene covers the window', (width, height, ratio) => {
    const view = fitViewport(width, height, ratio);
    expect(view.unit * ratio).toBe(Math.round(view.unit * ratio));
    expect(view.unit * ratio).toBeGreaterThanOrEqual(1);
    expect(view.width * view.unit).toBeGreaterThanOrEqual(width);
    expect(view.height * view.unit).toBeGreaterThanOrEqual(height);
});
