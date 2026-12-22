import { drawPatch, fill, noise, type Context } from '@/shared/lib/pixi/pixel-art';
import { createRandom } from '@/shared/lib/random';
import { drawDrift, SNOW } from '@/shared/lib/season/winter-art';
import { BELT, CHIMNEY, FURNACE, lineY, STRIP } from './layout';
import { drawBlades } from './scenery';

const drawPaws = (context: Context, x: number, y: number, count: number, dx: number, dy: number) => {
    for (let i = 0; i < count; i++) {
        const left = Math.round(x + i * dx + (i % 2) * 3);
        const top = Math.round(y + i * dy);
        fill(context, SNOW.dark, left, top, 2, 2);
        fill(context, SNOW.dark, left + 2, top - 1, 1, 1);
    }
};

/** Snow instead of grass. It is a little blue, so the boxes, the signs and the white flakes are easy to see. */
export const drawSnowGround = (context: Context, width: number, height: number) => {
    const random = createRandom(91);
    const place = (size: number) => Math.floor(random() * size);
    noise(context, ['#ccd9e6', '#d1ddea', '#c7d5e3', '#bfcede'], 0, 0, width, height, 7);
    for (let i = 0; i < (width * height) / 4200; i++) {
        const color = ['rgb(232 240 248 / 0.75)', 'rgb(176 196 218 / 0.5)', 'rgb(222 232 243 / 0.8)'][i % 3]!;
        drawPatch(context, color, place(width), place(height), 14 + place(30), random);
    }
    for (let i = 0; i < (width * height) / 3400; i++) drawBlades(context, place(width), place(height), i % 2 ? '#a99a63' : '#8c9a68');
    for (let i = 0; i < (width * height) / 900; i++) fill(context, '#ffffff', place(width), place(height), 1, 1);
    // It is warm near the furnace, and the grass is seen there.
    for (let i = 0; i < 26; i++) {
        const x = FURNACE.left - 40 + place(FURNACE.width + 84);
        const y = FURNACE.bottom - 12 + place(30);
        drawPatch(context, ['#7d9a55', '#6d8c49', '#8a8a5c'][i % 3]!, x, y, 6 + place(10), random);
    }
    // The cat has been for a walk.
    drawPaws(context, 14, 128, 14, 0.8, 9);
};

/** Snow on the planks and on the roof of the furnace. It never lies on a belt. */
export const drawSnowEdges = (context: Context, width: number, height: number, lines: readonly number[]) => {
    for (const position of lines) {
        const top = lineY(position) + STRIP.top;
        drawDrift(context, STRIP.left - 2, top + 1, width - STRIP.left + 6, 3, position * 41 + 7);
        drawDrift(context, STRIP.left - 3, top + STRIP.height + 3, width - STRIP.left + 8, 4, position * 37 + 1);
    }
    const random = createRandom(64);
    let left = 2;
    let right = 2;
    for (let y = FURNACE.bottom + 26; y < height; y++) {
        const step = (value: number) => Math.max(0, Math.min(5, value + (random() > 0.6 ? 1 : 0) - (random() > 0.6 ? 1 : 0)));
        left = step(left);
        right = step(right);
        const edge = { left: BELT.left - 13, right: BELT.left + BELT.width + 13 };
        fill(context, SNOW.main, edge.left - 2, y, left + 2, 1);
        fill(context, SNOW.dark, edge.left + left, y, 1, 1);
        fill(context, SNOW.main, edge.right - right, y, right + 2, 1);
        fill(context, SNOW.light, edge.right - right, y, 1, 1);
    }
    const roof = { left: FURNACE.left - 3, y: FURNACE.top - 6 };
    // No snow around the hot chimney.
    drawDrift(context, roof.left, roof.y, CHIMNEY.x - roof.left - 5, 4, 12);
    drawDrift(context, CHIMNEY.x + CHIMNEY.width + 3, roof.y, FURNACE.left + FURNACE.width + 3 - CHIMNEY.x - CHIMNEY.width - 3, 3, 15);
};
