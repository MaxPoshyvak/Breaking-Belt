import { createCanvas, createRandom, fill, INK, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';
import { BELT, FURNACE, LINE_BELT, lineY, MOUTH, SIGN, SLOT_GAP, STRIP } from './layout';
import { drawGrass, drawPlanks, drawPlants } from './scenery';

const SHADE = 'rgb(20 34 18 / 0.35)';

const drawBelt = (context: Context, height: number) => {
    const { left, width, top } = BELT;
    const length = height - top;
    fill(context, SHADE, left + width + 13, top, 3, length);
    drawPlanks(context, left - 13, top, width + 26, length, 9);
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

/** Concrete, rails and shadows of one line. The belt itself moves, so it is drawn in the scene. */
const drawLine = (context: Context, y: number, width: number) => {
    const { left, top, height } = STRIP;
    fill(context, SHADE, left, y + top + height, width - left, 4);
    drawPlanks(context, left, y + top, width - left + 1, height, 10);

    const belt = { x: LINE_BELT.left, y: y + LINE_BELT.top, width: width - LINE_BELT.left };
    fill(context, SHADOW, belt.x, belt.y + LINE_BELT.height, belt.width, 4);
    fill(context, INK, belt.x, belt.y, belt.width, LINE_BELT.height);
    fill(context, '#969286', belt.x, belt.y + 1, belt.width, 3);
    fill(context, '#6f6c62', belt.x, belt.y + LINE_BELT.height - 4, belt.width, 3);
    for (let x = belt.x + 3; x < width; x += 24) {
        fill(context, '#55544f', x, belt.y + 2, 1, 1);
        fill(context, '#44423c', x, belt.y + LINE_BELT.height - 3, 1, 1);
    }
};

/** Everything that never moves, in one picture. */
export const drawBackground = (width: number, height: number, lines: readonly number[]): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(width, height);
    drawGrass(context, width, height);
    drawPlants(context, width, height, [
        { x: FURNACE.left - 34, y: 0, width: FURNACE.width + 40, height: FURNACE.bottom + 12 },
        { x: BELT.left - 14, y: 0, width: BELT.width + 30, height },
        ...lines.map((line) => ({ x: STRIP.left, y: lineY(line) + STRIP.top, width, height: STRIP.height + 4 })),
        // The sign of the next line.
        { x: SIGN.left, y: lineY(lines.length + 1) - 30, width: 130, height: 22 },
    ]);
    drawBelt(context, height);
    for (const position of lines) drawLine(context, lineY(position), width);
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
