import { createCanvas, createRandom } from '@/shared/lib/pixi/pixel-art';
import { BELT, FURNACE, MOUTH, SLOT_GAP } from './layout';

type Context = CanvasRenderingContext2D;

const INK = '#1a1918';
const SHADOW = 'rgb(26 25 24 / 0.3)';
const GROUND = ['#574c3a', '#5c513e', '#524736', '#4d4333'];
const CONCRETE = ['#706f6a', '#74736e', '#6b6a65', '#66655f'];

const fill = (context: Context, color: string, x: number, y: number, width: number, height: number) => {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
};

/** Fine noise of four close shades. The first one is the main color. */
const noise = (context: Context, colors: string[], x: number, y: number, width: number, height: number, seed: number) => {
    const random = createRandom(seed);
    fill(context, colors[0]!, x, y, width, height);
    for (let row = y; row < y + height; row++) {
        for (let column = x; column < x + width; column++) {
            const value = random();
            if (value < 0.5) continue;
            fill(context, colors[value < 0.72 ? 1 : value < 0.94 ? 2 : 3]!, column, row, 1, 1);
        }
    }
};

const drawGround = (context: Context, width: number, height: number) => {
    noise(context, GROUND, 0, 0, width, height, 7);
    const random = createRandom(91);
    for (let i = 0; i < (width * height) / 900; i++) {
        const x = Math.floor(random() * width);
        const y = Math.floor(random() * height);
        if (random() > 0.4) {
            fill(context, '#4b5a34', x, y, 1, 1);
            fill(context, '#4b5a34', x + 2, y + 1, 1, 1);
            fill(context, '#47522f', x + 1, y + 3, 1, 1);
        } else {
            fill(context, '#7a6d54', x, y, 2, 1);
            fill(context, '#6b5f49', x + 3, y + 2, 1, 1);
        }
    }
};

const drawBelt = (context: Context, height: number) => {
    const { left, width, top } = BELT;
    const length = height - top;
    noise(context, CONCRETE, left - 12, top, width + 24, length, 3);
    fill(context, '#55544f', left - 12, top, 1, length);
    fill(context, '#55544f', left + width + 11, top, 1, length);
    fill(context, SHADOW, left + width + 4, top, 5, length);
    fill(context, INK, left - 4, top, width + 8, length);
    fill(context, '#969286', left - 3, top, 3, length);
    fill(context, '#b0ac9f', left - 3, top, 1, length);
    fill(context, '#6f6c62', left + width, top, 3, length);
};

/** Firelight on the ground, in hard steps. */
const drawGlow = (context: Context) => {
    for (const radius of [62, 46, 30]) {
        for (let y = 0; y < radius; y += 2) {
            const half = Math.round(Math.sqrt(radius * radius - y * y));
            fill(context, 'rgb(224 118 40 / 0.06)', BELT.center - half, FURNACE.bottom - 5 + y, half * 2, 2);
        }
    }
};

const drawFurnace = (context: Context) => {
    const { left, top, width, bottom } = FURNACE;
    fill(context, SHADOW, left + 4, bottom, width + 2, 3);
    fill(context, INK, left, top, width, bottom - top);
    fill(context, '#5d3021', left + 1, top + 1, width - 2, bottom - top - 2);
    for (let row = 0; row * 7 < bottom - top - 2; row++) {
        const y = top + 1 + row * 7;
        for (let x = left + 1 - (row % 2) * 7; x < left + width - 1; x += 14) {
            const from = Math.max(left + 1, x);
            const to = Math.min(left + width - 1, x + 13);
            const rows = Math.min(6, bottom - 1 - y);
            if (to <= from) continue;
            fill(context, (row * 5 + x) % 3 ? '#814730' : '#7a4230', from, y, to - from, rows);
            fill(context, '#935339', from, y, to - from, 1);
        }
    }
    fill(context, '#33241a', MOUTH.left, MOUTH.top, MOUTH.width, bottom - MOUTH.top);
    fill(context, '#4f1a0c', MOUTH.left + 2, MOUTH.top + 2, MOUTH.width - 4, bottom - MOUTH.top - 2);

    // The slab on top and the chimney.
    fill(context, INK, left - 2, top - 8, width + 4, 9);
    fill(context, '#6f6f6c', left - 1, top - 7, width + 2, 7);
    fill(context, '#93938f', left - 1, top - 7, width + 2, 1);
    fill(context, '#535350', left - 1, top - 1, width + 2, 1);
    fill(context, INK, 100, 0, 15, top - 3);
    fill(context, '#60605e', 101, 0, 13, top - 4);
    fill(context, '#7d7d7a', 101, 0, 1, top - 4);
    fill(context, '#4c4c4a', 112, 0, 2, top - 4);
};

/** Everything that never moves, in one picture. */
export const drawBackground = (width: number, height: number): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(width, height);
    drawGround(context, width, height);
    drawBelt(context, height);
    drawFurnace(context);
    drawGlow(context);
    return canvas;
};

/** One repeating piece of the belt. The arrow sits between two places for boxes. */
export const drawBeltTile = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(BELT.width, SLOT_GAP);
    fill(context, '#383737', 0, 0, BELT.width, SLOT_GAP);
    for (let y = 0; y < SLOT_GAP; y += 4) fill(context, '#333232', 0, y, BELT.width, 1);
    const middle = Math.floor(BELT.width / 2);
    for (let i = 0; i < 7; i++) {
        fill(context, '#a98335', middle - i, 11 + i, 1, 2);
        fill(context, '#a98335', middle + i, 11 + i, 1, 2);
    }
    return canvas;
};

export const FLAME = { width: MOUTH.width - 6, height: 32 };

/** The fire is a short loop of ready frames. */
export const drawFlames = (frames: number): HTMLCanvasElement[] =>
    Array.from({ length: frames }, (_, frame) => {
        const { canvas, context } = createCanvas(FLAME.width, FLAME.height);
        const random = createRandom(1000 + frame * 77);
        for (let x = 0; x < FLAME.width; x++) {
            const isTongue = x % 5 === frame % 5 || x % 7 === frame % 7;
            const height = Math.round(11 + random() * (isTongue ? 19 : 8));
            for (const [part, color] of [[1, '#d9581b'], [0.68, '#f2912c'], [0.38, '#ffd272']] as const) {
                const rows = Math.round(height * part);
                fill(context, color, x, FLAME.height - rows, 1, rows);
            }
        }
        return canvas;
    });

/** The glow around a rare box, in two hard steps. */
export const drawRareGlow = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(29, 29);
    for (const [margin, color] of [[0, 'rgb(255 204 87 / 0.2)'], [3, 'rgb(255 204 87 / 0.35)']] as const) {
        const size = 29 - margin * 2;
        fill(context, color, margin + 3, margin, size - 6, size);
        fill(context, color, margin, margin + 3, 3, size - 6);
        fill(context, color, margin + size - 3, margin + 3, 3, size - 6);
    }
    return canvas;
};

/** Size at which one pixel of the Tiny5 font is exactly one art pixel. */
const LABEL_FONT_PX = 8;

/** A steel sign. Its width follows the text, because Ukrainian is often longer. */
export const drawSign = (text: string, fontFamily: string): HTMLCanvasElement => {
    const probe = createCanvas(1, 1).context;
    const font = `${LABEL_FONT_PX}px ${fontFamily}`;
    probe.font = font;
    const width = Math.ceil(probe.measureText(text).width) + 11;
    const { canvas, context } = createCanvas(width, 15);

    // The browser smooths letters. Keep only full pixels, so they stay as sharp as the sprites.
    context.font = font;
    context.fillStyle = '#ece4d0';
    context.textBaseline = 'alphabetic';
    context.fillText(text, 6, 10);
    const pixels = context.getImageData(0, 0, width, 15);
    for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i]! > 127 ? 255 : 0;
    context.putImageData(pixels, 0, 0);

    context.globalCompositeOperation = 'destination-over';
    fill(context, '#31312f', 1, 1, width - 2, 13);
    context.globalCompositeOperation = 'source-over';
    fill(context, '#55554f', 1, 1, width - 2, 1);
    fill(context, INK, 0, 0, width, 1);
    fill(context, INK, 0, 14, width, 1);
    fill(context, INK, 0, 0, 1, 15);
    fill(context, INK, width - 1, 0, 1, 15);
    return canvas;
};
