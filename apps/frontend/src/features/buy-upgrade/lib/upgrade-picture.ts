import type { UpgradeRequest } from '@my-app/types';
import { drawGoods, drawLineBeltTile, drawLineRails, LINE_BELT_HEIGHT, LINE_BELT_WITH_RAILS } from '@/entities/belt-event';
import { createCanvas, disc, drawPlanks, fill, INK, plate, type Context } from '@/shared/lib/pixi/pixel-art';

export type UpgradeKind = UpgradeRequest['kind'] | 'line';

/** In art pixels. */
export const UPGRADE_PICTURE = { width: 48, height: 40 };
const { width: WIDTH, height: HEIGHT } = UPGRADE_PICTURE;

const ORANGE = { base: '#bf7324', light: '#f2a03c', dark: '#834b14' };

const drawFloor = (context: Context) => drawPlanks(context, -30, -1, WIDTH + 60, HEIGHT + 2, 10);

const putGoods = (context: Context, type: Parameters<typeof drawGoods>[0]['type'], x: number, y: number) =>
    context.drawImage(drawGoods({ type, scanned: false, packed: false }), x, y);

const drawBelt = (context: Context, y: number, x = 0) => {
    drawLineRails(context, x, y, WIDTH - x);
    const tile = drawLineBeltTile();
    for (let at = x; at < WIDTH; at += tile.width) context.drawImage(tile, at, y + (LINE_BELT_WITH_RAILS - LINE_BELT_HEIGHT) / 2);
};

/** A thick straight part of the arm, drawn step by step so the pixels stay square. */
const drawBeam = (context: Context, from: readonly [number, number], to: readonly [number, number], thick: number) => {
    const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
    const at = (step: number) => [0, 1].map((axis) => Math.round(from[axis]! + ((to[axis]! - from[axis]!) * step) / steps)) as [number, number];
    for (const [color, size, shift] of [[INK, thick + 2, -1], [ORANGE.base, thick, 0], [ORANGE.light, 1, 0]] as const) {
        for (let step = 0; step <= steps; step++) {
            const [x, y] = at(step);
            fill(context, color, x + shift, y + shift, size, size);
        }
    }
};

const drawArm = (context: Context, x: number, y: number) => {
    plate(context, '#54575a', x, y + 23, 19, 9);
    fill(context, '#74797c', x + 1, y + 24, 17, 1);
    plate(context, ORANGE.base, x + 3, y + 16, 13, 11);
    fill(context, ORANGE.light, x + 4, y + 17, 11, 1);
    fill(context, ORANGE.dark, x + 4, y + 24, 11, 2);
    drawBeam(context, [x + 8, y + 17], [x + 13, y + 3], 4);
    drawBeam(context, [x + 14, y + 3], [x + 26, y + 8], 3);
    for (const [cx, cy] of [[x + 9, y + 18], [x + 15, y + 4]] as const) {
        disc(context, INK, cx, cy, 3);
        disc(context, '#a2a8ab', cx, cy, 2);
    }
    // The claw.
    fill(context, INK, x + 24, y + 9, 8, 3);
    fill(context, '#a2a8ab', x + 25, y + 10, 6, 1);
    for (const claw of [x + 24, x + 29]) {
        fill(context, INK, claw, y + 11, 3, 5);
        fill(context, '#a2a8ab', claw + 1, y + 11, 1, 4);
    }
};

const DRAW: Record<UpgradeKind, (context: Context) => void> = {
    arm: (context) => {
        drawFloor(context);
        drawArm(context, 5, 5);
        putGoods(context, 'edit', 28, 22);
    },
    // A sieve: only what is chosen falls through.
    filter: (context) => {
        drawFloor(context);
        for (const [type, x] of [['edit', 1], ['new_article', 32]] as const) putGoods(context, type, x, 1);
        for (let row = 0; row < 11; row++) {
            const half = 17 - Math.round(row * 1.2);
            fill(context, INK, 24 - half - 1, 11 + row, half * 2 + 2, 1);
            fill(context, '#777b7b', 24 - half, 11 + row, half * 2, 1);
            fill(context, '#a9adac', 24 - half, 11 + row, 2, 1);
            fill(context, '#5a5e5d', 24 + half - 2, 11 + row, 2, 1);
        }
        plate(context, '#a9adac', 5, 9, 38, 4);
        plate(context, '#777b7b', 19, 21, 10, 5);
        putGoods(context, 'new_article', 17, 25);
    },
    warehouse: (context) => {
        fill(context, '#26262b', 0, 0, WIDTH, HEIGHT);
        for (const board of [18, 37]) {
            fill(context, '#ffb04d', 0, board, WIDTH, 1);
            fill(context, '#dd8630', 0, board + 1, WIDTH, 2);
        }
        [['edit', 5, 5], ['new_article', 25, 3], ['hot_topic', 5, 22]].forEach(([type, x, y]) =>
            putGoods(context, type as 'edit', Number(x), Number(y)),
        );
        for (const x of [0, WIDTH - 4]) {
            fill(context, INK, x, 0, 4, HEIGHT);
            fill(context, '#3d5471', x + 1, 0, 2, HEIGHT);
            fill(context, '#5a7ba3', x + 1, 0, 1, HEIGHT);
        }
    },
    truck: (context) => {
        fill(context, '#484848', 0, 0, WIDTH, HEIGHT);
        for (const x of [2, 20, 38]) fill(context, '#c49638', x, 37, 9, 1);
        plate(context, '#3a3c3f', 2, 5, 29, 23);
        fill(context, '#5a5e5d', 3, 6, 27, 1);
        fill(context, '#242422', 4, 9, 25, 17);
        putGoods(context, 'edit', 4, 13);
        fill(context, '#dcd6c4', 21, 16, 7, 9);
        plate(context, '#c65e2a', 31, 11, 15, 18);
        fill(context, '#ff8a42', 32, 12, 13, 1);
        plate(context, '#9fd0e8', 37, 14, 8, 6);
        fill(context, '#ffe08a', 44, 24, 2, 2);
        for (const x of [9, 22, 38]) {
            disc(context, INK, x, 30, 4);
            disc(context, '#77746a', x, 30, 2);
        }
    },
    lineBelt: (context) => {
        drawFloor(context);
        drawBelt(context, 8);
        putGoods(context, 'edit', 28, 13);
        // It has just been further left.
        for (const [x, y] of [[16, 14], [12, 18], [18, 22]] as const) fill(context, '#fff0b8', x, y, 9, 1);
    },
    line: (context) => {
        drawFloor(context);
        drawBelt(context, 9, 16);
        drawArm(context, 0, 5);
    },
};

export const drawUpgradePicture = (kind: UpgradeKind): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(WIDTH, HEIGHT);
    DRAW[kind](context);
    return canvas;
};
