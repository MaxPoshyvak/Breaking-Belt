import { createCanvas, disc, fill, INK, plate, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';
import { createRandom } from '@/shared/lib/random';
import { BELT, CHIMNEY, FURNACE, MOUTH } from './layout';

export const FLAME = { width: MOUTH.width - 4, height: 33 };
/** From the edge of a flame to its hot heart. */
const FIRE_COLORS = ['#a8310f', '#dd5a1a', '#f5922b', '#ffc850', '#fff0a8'];
/** How big the flame of each color is, compared to the biggest one. */
const FIRE_LAYERS = [1, 0.86, 0.66, 0.44, 0.22];
/** Middle, half width and height of each tongue of the fire, as shares of the mouth, and how it dances. */
const TONGUES = [
    { x: 0.1, half: 0.11, tall: 0.5, turns: 2, phase: 0.4 },
    { x: 0.27, half: 0.14, tall: 0.78, turns: 1, phase: 2.1 },
    { x: 0.41, half: 0.12, tall: 0.6, turns: 3, phase: 4.4 },
    { x: 0.53, half: 0.16, tall: 0.96, turns: 1, phase: 5.2 },
    { x: 0.67, half: 0.12, tall: 0.62, turns: 2, phase: 1.3 },
    { x: 0.78, half: 0.14, tall: 0.84, turns: 1, phase: 3.6 },
    { x: 0.92, half: 0.1, tall: 0.48, turns: 3, phase: 0.9 },
] as const;

/** The fire as a loop of ready frames. `power` is 1 for the highest flames that fit into the mouth. */
export const drawFlames = (frames: number, power: number): HTMLCanvasElement[] =>
    Array.from({ length: frames }, (_, frame) => {
        const { width, height } = FLAME;
        const { canvas, context } = createCanvas(width, height);
        const time = (frame / frames) * Math.PI * 2;
        // Coals glow along the whole bottom.
        for (let x = 0; x < width; x++) fill(context, FIRE_COLORS[1]!, x, height - 3 - ((x * 5 + frame) % 3 ? 0 : 1), 1, 4);
        FIRE_LAYERS.forEach((share, layer) => {
            for (const { x, half, tall, turns, phase } of TONGUES) {
                const beat = 1 + 0.17 * Math.sin(time * turns + phase) + 0.08 * Math.sin(time * (turns + 2) + phase * 2);
                const top = Math.min(height, height * tall * beat * power) * share;
                for (let y = 0; y < top; y++) {
                    const up = y / top;
                    // The tip bends more than the foot.
                    const bend = Math.sin(time * turns + phase - y * 0.21) * 2.6 * up;
                    const wide = half * width * (0.45 + 0.55 * share) * Math.sqrt(1 - up) * (1 - 0.35 * up);
                    const left = Math.round(x * width + bend - wide);
                    const right = Math.round(x * width + bend + wide);
                    fill(context, FIRE_COLORS[layer]!, left, height - 1 - y, Math.max(1, right - left), 1);
                }
            }
        });
        // Pieces that came off fly up and go out.
        for (const [x, from, turns] of [[0.3, 0, 1], [0.6, 0.45, 1], [0.8, 0.7, 1]] as const) {
            const rise = (frame / frames * turns + from) % 1;
            const y = Math.round(height * (0.45 - rise * 0.42 * power) - 1);
            if (rise < 0.85 && y >= 0) fill(context, FIRE_COLORS[rise < 0.4 ? 2 : 1]!, Math.round(x * width + Math.sin(rise * 7) * 2), y, 1, rise < 0.5 ? 2 : 1);
        }
        return canvas;
    });

const BRICKS = ['#814730', '#7a4230', '#8a4e35', '#743c2b'];

const drawBricks = (context: Context, x: number, y: number, width: number, height: number) => {
    const random = createRandom(x * 7 + y);
    fill(context, '#4a261b', x, y, width, height);
    for (let row = 0; row * 6 < height; row++) {
        for (let left = x - (row % 2) * 6 - 1; left < x + width; left += 12) {
            const from = Math.max(x, left);
            const to = Math.min(x + width, left + 11);
            const rows = Math.min(5, height - row * 6);
            if (to <= from) continue;
            const top = y + row * 6;
            fill(context, BRICKS[Math.floor(random() * BRICKS.length)]!, from, top, to - from, rows);
            fill(context, 'rgb(255 190 140 / 0.17)', from, top, to - from, 1);
            fill(context, 'rgb(30 10 5 / 0.25)', from, top + rows - 1, to - from, 1);
            if (random() > 0.7) fill(context, 'rgb(30 10 5 / 0.3)', from + 2, top + 2, 2, 1);
        }
    }
    // Light from the left, shade on the right.
    fill(context, 'rgb(255 200 150 / 0.14)', x, y, 1, height);
    fill(context, 'rgb(20 8 4 / 0.3)', x + width - 3, y, 3, height);
};

const drawChimney = (context: Context) => {
    const { x, y, width, bottom } = CHIMNEY;
    plate(context, '#60605e', x, y + 4, width, bottom - y - 4);
    fill(context, '#82827e', x + 1, y + 4, 2, bottom - y - 5);
    fill(context, '#474745', x + width - 4, y + 4, 3, bottom - y - 5);
    plate(context, '#6f6f6c', x - 2, y, width + 4, 6);
    fill(context, '#98988f', x - 1, y + 1, width + 2, 1);
    fill(context, '#2b2a28', x + 1, y + 2, width - 2, 1);
};

const drawArch = (context: Context) => {
    const { left, top, width } = MOUTH;
    const { bottom } = FURNACE;
    // Stones around the mouth.
    plate(context, '#6d6a63', left - 4, top - 5, width + 8, bottom - top + 5);
    for (let y = top - 4; y < bottom - 2; y += 7) {
        for (const x of [left - 3, left + width]) {
            fill(context, '#8d897f', x, y, 3, 1);
            fill(context, '#45423d', x, y + 6, 3, 1);
        }
    }
    for (let x = left - 3; x < left + width + 3; x += 9) {
        const stone = Math.min(8, left + width + 3 - x);
        fill(context, '#8d897f', x, top - 4, stone, 1);
        fill(context, '#45423d', x + stone, top - 4, 1, 4);
    }
    fill(context, INK, left, top - 1, width, bottom - top + 1);
    // The back wall glows, more so near the bottom.
    const tall = bottom - top - 1;
    fill(context, '#2a0f08', left + 1, top, width - 2, tall);
    fill(context, '#3d140a', left + 2, top + 6, width - 4, tall - 6);
    fill(context, '#561c0c', left + 3, top + 13, width - 6, tall - 13);
};

/** Coal for the fire and a shovel. */
const drawCoal = (context: Context, x: number, y: number) => {
    const random = createRandom(55);
    fill(context, SHADOW, x + 1, y + 13, 36, 3);
    for (let row = 0; row < 14; row++) {
        const half = Math.round(4 + row * 0.95);
        fill(context, INK, x + 17 - half - 1, y + row, half * 2 + 3, 1);
        if (row > 0 && row < 13) fill(context, '#2e2d31', x + 17 - half, y + row, half * 2 + 1, 1);
    }
    for (let i = 0; i < 34; i++) {
        const row = 2 + Math.floor(random() * 10);
        const half = 3 + row * 0.9;
        const left = Math.round(x + 17 + (random() - 0.5) * 2 * half);
        fill(context, random() > 0.45 ? '#45444b' : '#1f1e21', left, y + row, 2, 2);
        if (random() > 0.6) fill(context, '#77767f', left, y + row, 1, 1);
    }
    for (let i = 0; i < 15; i++) {
        fill(context, INK, x + 27 + Math.floor(i / 3) - 1, y - 6 + i, 4, 1);
        fill(context, '#a8744a', x + 27 + Math.floor(i / 3), y - 6 + i, 2, 1);
    }
    plate(context, '#8b9196', x + 29, y + 7, 8, 8);
    fill(context, '#b5babd', x + 30, y + 8, 6, 1);
    plate(context, '#7d5638', x + 24, y - 9, 7, 4);
};

/** Firewood next to the furnace. */
const drawLogs = (context: Context, x: number, y: number) => {
    fill(context, SHADOW, x + 2, y + 1, 31, 3);
    for (const [row, count] of [[0, 4], [1, 3], [2, 2]] as const) {
        for (let i = 0; i < count; i++) {
            const left = x + 4 + row * 4 + i * 8;
            const middle = y - 3 - row * 7;
            disc(context, INK, left, middle, 4);
            disc(context, '#7d5638', left, middle, 3);
            disc(context, '#c99a63', left, middle, 2);
            fill(context, '#94683c', left, middle, 1, 1);
            fill(context, '#e3bd87', left - 1, middle - 2, 2, 1);
        }
    }
};

export const drawFurnace = (context: Context) => {
    const { left, top, width, bottom } = FURNACE;
    drawCoal(context, 13, 107);
    drawLogs(context, left + width + 9, bottom - 2);
    fill(context, SHADOW, left + 5, bottom, width + 2, 4);
    fill(context, SHADOW, left + width, top + 6, 5, bottom - top - 6);
    drawChimney(context);
    fill(context, INK, left, top, width, bottom - top);
    drawBricks(context, left + 1, top + 1, width - 2, bottom - top - 2);
    drawArch(context);
    // The slab on top.
    plate(context, '#74736d', left - 3, top - 7, width + 6, 9);
    fill(context, '#9c9a90', left - 2, top - 6, width + 4, 1);
    fill(context, '#55544f', left - 2, top - 1, width + 4, 2);
    for (let x = left + 12; x < left + width; x += 19) fill(context, '#55544f', x, top - 5, 1, 4);
};

/** Firelight on the ground, in hard steps. Two sizes, so it can flicker. */
export const drawFireLight = (grow: number): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(140, 72);
    for (const radius of [58, 43, 28]) {
        const size = radius + grow;
        for (let y = 0; y < size; y++) {
            const half = Math.round(Math.sqrt(size * size - y * y));
            fill(context, 'rgb(255 138 44 / 0.07)', 70 - half, y, half * 2, 1);
        }
    }
    return canvas;
};
export const FIRE_LIGHT = { x: BELT.center - 70, y: FURNACE.bottom - 1 };
