import { createCanvas, fill, noise, INK, plate, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';
import type { Season } from '@/shared/lib/season';
import { SNOW_SHADE } from '@/shared/lib/season/winter-art';
import { BELT, FURNACE, LINE_BELT, lineY, SIGN, SLOT_GAP, STRIP } from './layout';
import { drawFurnace } from './furnace';
import type { Area } from './plants';
import { drawEdgeGrass, drawGrass, drawPlanks, drawWorn } from './scenery';
import { drawSnowEdges, drawSnowGround } from './winter-ground';

const SHADE = 'rgb(20 34 18 / 0.35)';

const drawBelt = (context: Context, height: number, shade: string) => {
    const { left, width, top } = BELT;
    const length = height - top;
    fill(context, shade, left + width + 13, top, 3, length);
    drawPlanks(context, left - 13, top, width + 26, length, 9);
    fill(context, SHADOW, left + width + 4, top, 5, length);
    fill(context, INK, left - 4, top, width + 8, length);
    fill(context, '#969286', left - 3, top, 3, length);
    fill(context, '#b0ac9f', left - 3, top, 1, length);
    fill(context, '#6f6c62', left + width, top, 3, length);
    for (let y = top + 6; y < height; y += 14) {
        fill(context, '#55544f', left - 2, y, 1, 1);
        fill(context, '#44423c', left + width + 1, y, 1, 1);
    }
};

/** Concrete, rails and shadows of one line. The belt itself moves, so it is drawn in the scene. */
const drawLine = (context: Context, y: number, width: number, shade: string) => {
    const { left, top, height } = STRIP;
    fill(context, shade, left, y + top + height, width - left, 4);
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
    // The drum at the start.
    plate(context, '#77746a', belt.x - 4, belt.y + 1, 6, LINE_BELT.height - 2);
    fill(context, '#a29e91', belt.x - 3, belt.y + 2, 1, LINE_BELT.height - 4);
    fill(context, '#4c4a43', belt.x, belt.y + 2, 1, LINE_BELT.height - 4);
};

/** Places where no plant may stand. */
export const takenAreas = (width: number, height: number, lines: readonly number[]): Area[] => [
    { x: 0, y: 0, width: FURNACE.left + FURNACE.width + 45, height: FURNACE.bottom + 24 },
    { x: BELT.left - 14, y: 0, width: BELT.width + 30, height },
    ...lines.map((line) => ({ x: STRIP.left, y: lineY(line) + STRIP.top, width, height: STRIP.height + 4 })),
    // The sign of the next line.
    { x: SIGN.left, y: lineY(lines.length + 1) - 30, width: 130, height: 22 },
];

/** Everything that never moves, in one picture. */
export const drawBackground = (
    width: number,
    height: number,
    lines: readonly number[],
    season: Season | null,
): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(width, height);
    if (season === 'newYear') {
        drawSnowGround(context, width, height);
        drawBelt(context, height, SNOW_SHADE);
        for (const position of lines) drawLine(context, lineY(position), width, SNOW_SHADE);
        drawFurnace(context);
        drawSnowEdges(context, width, height, lines);
        return canvas;
    }
    drawGrass(context, width, height);
    drawWorn(context, FURNACE.left - 30, FURNACE.bottom - 12, FURNACE.width + 70, 34);
    for (const position of lines) drawWorn(context, STRIP.left, lineY(position) + STRIP.top + STRIP.height + 2, 90, 10);
    drawBelt(context, height, SHADE);
    for (const position of lines) drawLine(context, lineY(position), width, SHADE);
    for (const position of lines) {
        const { left, top, height: tall } = STRIP;
        drawEdgeGrass(context, left + 4, lineY(position) + top + tall + 5, width - left, position * 37 + 1);
    }
    drawFurnace(context);
    return canvas;
};

/** One repeating piece of the belt. The arrow sits between two places for boxes. */
export const drawBeltTile = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(BELT.width, SLOT_GAP);
    noise(context, ['#383737', '#3b3a3a', '#363535', '#333232'], 0, 0, BELT.width, SLOT_GAP, 21);
    for (let y = 0; y < SLOT_GAP; y += 4) {
        fill(context, '#2f2e2e', 0, y, BELT.width, 1);
        fill(context, '#413f3e', 0, y + 1, BELT.width, 1);
    }
    fill(context, 'rgb(0 0 0 / 0.3)', 0, 0, 2, SLOT_GAP);
    fill(context, 'rgb(0 0 0 / 0.15)', BELT.width - 1, 0, 1, SLOT_GAP);
    const middle = Math.floor(BELT.width / 2);
    for (let i = 0; i < 7; i++) {
        fill(context, '#a98335', middle - i, 11 + i, 1, 2);
        fill(context, '#a98335', middle + i, 11 + i, 1, 2);
    }
    return canvas;
};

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
