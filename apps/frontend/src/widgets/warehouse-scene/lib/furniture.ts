import {
    createCanvas,
    disc,
    drawSign,
    drawText,
    fill,
    INK,
    noise,
    plate,
    SHADOW,
    YELLOW,
    type Context,
} from '@/shared/lib/pixi/pixel-art';
import { BAY, INTAKE, MARKET, RACK, SAFE, TRUCK, WORKBENCH, YARD_WIDTH } from './layout';

const FLOOR = ['#6b6862', '#706d66', '#65625c', '#5e5b56'];
const ROAD = ['#454750', '#494b55', '#41434b', '#3c3e46'];
const WALL_BOTTOM = 62;

/** The brick wall behind the rack. */
const drawWall = (context: Context) => {
    fill(context, '#5d3021', 0, 0, YARD_WIDTH, WALL_BOTTOM);
    for (let row = 0; row * 7 < WALL_BOTTOM; row++) {
        for (let x = -(row % 2) * 7; x < YARD_WIDTH; x += 14) {
            const from = Math.max(0, x);
            const width = Math.min(YARD_WIDTH, x + 13) - from;
            fill(context, (row * 5 + x) % 3 ? '#7d4632' : '#87503a', from, row * 7, width, 6);
            fill(context, '#955c43', from, row * 7, width, 1);
        }
    }
    fill(context, INK, 0, WALL_BOTTOM, YARD_WIDTH, 1);
    fill(context, SHADOW, 0, WALL_BOTTOM + 1, YARD_WIDTH, 5);
};

const drawForklift = (context: Context, x: number, y: number) => {
    fill(context, SHADOW, x + 4, y + 43, 74, 4);
    // The pallet with sacks.
    plate(context, '#8b6240', x + 48, y + 38, 30, 5);
    plate(context, '#c9ab78', x + 50, y + 27, 26, 12);
    plate(context, '#d6ba88', x + 53, y + 17, 20, 11);
    fill(context, '#a98b5b', x + 54, y + 25, 18, 1);
    fill(context, INK, x + 44, y + 40, 34, 2);
    // The mast, the body and the roof.
    plate(context, '#5b6066', x + 40, y, 5, 42);
    plate(context, '#d98a2b', x, y + 20, 38, 19);
    fill(context, '#f5ae4c', x + 1, y + 21, 36, 1);
    fill(context, '#a5621a', x + 1, y + 35, 36, 3);
    plate(context, '#34373c', x + 12, y + 14, 10, 9);
    fill(context, INK, x + 8, y + 2, 2, 19);
    fill(context, INK, x + 33, y + 2, 2, 19);
    plate(context, '#5b6066', x + 5, y, 33, 4);
    for (const wheel of [x + 9, x + 30]) {
        disc(context, INK, wheel, y + 39, 6);
        disc(context, '#8b8f8d', wheel, y + 39, 2);
    }
};

/** Everything in the warehouse that never moves: the wall, the floor, the road and the belt from the factory. */
export const drawYard = (width: number, height: number): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(width, height);
    noise(context, FLOOR, 0, 0, YARD_WIDTH, height, 11);
    for (let x = 0; x < YARD_WIDTH; x += 40) fill(context, '#5a5751', x, 0, 1, height);
    for (let y = WALL_BOTTOM; y < height; y += 40) fill(context, '#5a5751', 0, y, YARD_WIDTH, 1);
    drawWall(context);
    noise(context, ROAD, YARD_WIDTH, 0, width - YARD_WIDTH, height, 13);
    for (let y = 0; y < height; y += 12) {
        fill(context, '#e0a838', YARD_WIDTH, y, 9, 6);
        fill(context, INK, YARD_WIDTH, y + 6, 9, 6);
    }

    fill(context, SHADOW, RACK.x + 6, RACK.y + BAY.height * RACK.rows, BAY.width * RACK.columns, 6);
    drawForklift(context, 268, 238);

    const { y, width: length, height: belt } = INTAKE;
    fill(context, SHADOW, 0, y + belt, length + 3, 4);
    fill(context, INK, 0, y, length, belt);
    fill(context, '#969286', 0, y + 1, length - 1, 3);
    fill(context, '#6f6c62', 0, y + belt - 4, length - 1, 3);
    return canvas;
};

/** One bay of the rack. The bays touch each other, so together they are one thing. */
export const drawBay = (label: string, count: string, font: string): HTMLCanvasElement => {
    const { width, height, label: beam } = BAY;
    const { canvas, context } = createCanvas(width + 1, height + 1);
    fill(context, INK, 0, 0, width + 1, height + 1);
    fill(context, '#26262b', 4, beam, width - 7, height - beam);
    fill(context, '#1d1d21', 4, beam, width - 7, 5);
    // The label is painted on the beam.
    fill(context, '#3d5471', 1, 1, width - 1, beam - 1);
    fill(context, '#5a7ba3', 1, 1, width - 1, 1);
    fill(context, '#2b3d54', 1, beam - 2, width - 1, 1);
    context.drawImage(drawText(label, font), 7, 1);
    if (count) {
        const number = drawText(count, font, YELLOW);
        context.drawImage(number, width - 6 - number.width, 1);
    }
    for (const y of [beam + 29, height - 5]) {
        fill(context, '#ffb04d', 4, y, width - 7, 1);
        fill(context, '#dd8630', 4, y + 1, width - 7, 2);
        fill(context, '#7e4614', 4, y + 3, width - 7, 1);
    }
    for (const x of [1, width - 3]) {
        fill(context, '#3d5471', x, beam, 3, height - beam);
        fill(context, '#5a7ba3', x, beam, 1, height - beam);
        for (let y = beam + 4; y < height; y += 6) fill(context, '#22303f', x + 1, y, 1, 2);
    }
    return canvas;
};

/** A small safe. It shines when there is something inside. */
export const drawSafe = (isFull: boolean): HTMLCanvasElement => {
    const { width, height } = SAFE;
    const { canvas, context } = createCanvas(width + 4, height + 4);
    fill(context, SHADOW, 4, height - 1, width, 4);
    plate(context, '#2f343a', 4, height - 6, 7, 5);
    plate(context, '#2f343a', width - 11, height - 6, 7, 5);
    plate(context, '#56707f', 0, 0, width, height - 4);
    fill(context, '#7e9dac', 1, 1, width - 2, 1);
    fill(context, '#7e9dac', 1, 1, 1, height - 6);
    fill(context, '#3c505c', 1, height - 7, width - 2, 2);
    plate(context, '#486170', 5, 5, width - 10, height - 14);
    fill(context, '#5f7f90', 6, 6, width - 12, 1);
    const x = Math.floor(width / 2) - 3;
    disc(context, INK, x, 19, 8);
    disc(context, isFull ? YELLOW : '#b9c2c6', x, 19, 7);
    disc(context, isFull ? '#d89a2a' : '#7f8a90', x, 19, 4);
    fill(context, INK, x, 13, 1, 13);
    fill(context, INK, x - 6, 19, 13, 1);
    plate(context, '#c9a23f', width - 12, 14, 4, 11);
    return canvas;
};

/** A workbench with tools. Upgrades are made here. */
export const drawWorkbench = (): HTMLCanvasElement => {
    const { width, height } = WORKBENCH;
    const { canvas, context } = createCanvas(width + 4, height + 4);
    fill(context, SHADOW, 4, height, width, 3);
    // The legs, the drawer and the top.
    plate(context, '#6b4528', 3, 20, 7, height - 20);
    plate(context, '#6b4528', width - 10, 20, 7, height - 20);
    plate(context, '#7d5638', 9, 21, width - 18, 10);
    fill(context, '#c9a23f', Math.floor(width / 2) - 3, 25, 7, 2);
    plate(context, '#a8744a', 0, 15, width, 7);
    fill(context, '#cf9864', 1, 16, width - 2, 1);
    // The vice, the wrench and the red box of tools.
    plate(context, '#6d8794', 6, 7, 14, 9);
    fill(context, '#93b0bd', 7, 8, 12, 1);
    plate(context, '#4b5f69', 9, 3, 8, 5);
    plate(context, '#c6473a', 44, 5, 22, 11);
    fill(context, '#ea6c58', 45, 6, 20, 1);
    fill(context, INK, 50, 2, 10, 1);
    fill(context, INK, 50, 2, 1, 3);
    fill(context, INK, 59, 2, 1, 3);
    plate(context, '#e8c04a', 53, 9, 4, 3);
    plate(context, '#b9c2c6', 24, 11, 15, 4);
    disc(context, INK, 25, 12, 3);
    disc(context, '#b9c2c6', 25, 12, 2);
    fill(context, INK, 23, 12, 3, 1);
    return canvas;
};

/** The black market: a dark stall with a lamp. Goods are put on the counter. */
export const drawMarket = (label: string, offer: string, font: string): HTMLCanvasElement => {
    const { width, height } = MARKET;
    const { canvas, context } = createCanvas(width + 6, height + 4);
    fill(context, SHADOW, 6, height, width, 4);
    plate(context, '#35223f', 3, 10, width - 6, height - 10);
    fill(context, '#1b1322', 7, 26, width - 14, 26);
    // The lamp and its light, in hard steps.
    const lamp = width - 34;
    for (const [half, alpha] of [[24, 0.1], [15, 0.14], [8, 0.2]] as const) {
        fill(context, `rgb(255 178 74 / ${alpha})`, lamp - half, 27, half * 2 + 1, 25);
    }
    fill(context, INK, lamp, 26, 1, 4);
    plate(context, '#ffd27a', lamp - 3, 30, 7, 6);
    // The dealer.
    const dealer = Math.floor(width / 2) - 4;
    fill(context, INK, dealer - 9, 41, 19, 11);
    fill(context, '#4d3a63', dealer - 8, 42, 17, 10);
    disc(context, INK, dealer, 36, 7);
    disc(context, '#5f4a7a', dealer, 36, 6);
    fill(context, '#1b1322', dealer - 4, 34, 9, 5);
    fill(context, YELLOW, dealer - 3, 35, 2, 2);
    fill(context, YELLOW, dealer + 2, 35, 2, 2);
    // The counter.
    plate(context, '#7a4f33', 0, 52, width, height - 52);
    fill(context, '#a8744a', 1, 53, width - 2, 2);
    for (let x = 14; x < width; x += 26) fill(context, '#5d3a24', x, 56, 1, height - 57);
    const text = drawText(offer, font, YELLOW);
    context.drawImage(text, Math.floor((width - text.width) / 2), 58);
    // The awning and the sign.
    for (let x = 0, stripe = 0; x < width; x += 10, stripe++) {
        const wide = Math.min(10, width - x);
        fill(context, INK, x, 13, wide, 13);
        fill(context, stripe % 2 ? '#8e3a6b' : '#e8dcc2', x, 13, wide, 10);
        fill(context, stripe % 2 ? '#8e3a6b' : '#e8dcc2', x + 1, 23, wide - 2, 2);
        fill(context, 'rgb(0 0 0 / 0.22)', x, 21, wide, 2);
    }
    context.drawImage(drawSign(label, font, { minWidth: width }), 0, 0);
    return canvas;
};

/** The truck, empty. */
export const drawTruck = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(TRUCK.width + 4, TRUCK.height);
    fill(context, SHADOW, 4, 76, TRUCK.width, 7);
    // The trailer.
    plate(context, '#54585a', 1, 60, 132, 10);
    plate(context, '#8f9391', 1, 4, 132, 60);
    fill(context, '#b2b6b4', 2, 6, 1, 56);
    plate(context, '#262524', 5, 8, 124, 52);
    for (let x = 16; x < 128; x += 10) fill(context, '#302f2d', x, 9, 1, 50);
    plate(context, '#a4a8a5', 0, 0, 134, 6);
    fill(context, '#c3c7c4', 1, 1, 132, 1);
    // The cab.
    fill(context, INK, 132, 58, 8, 7);
    plate(context, '#868a89', 138, 10, 6, 28);
    plate(context, '#c65e2a', 138, 20, 45, 47);
    plate(context, '#868a89', 138, 10, 6, 28);
    fill(context, '#ff8a42', 144, 21, 38, 1);
    fill(context, '#8c3f19', 149, 46, 1, 20);
    fill(context, '#5a2810', 153, 50, 6, 2);
    plate(context, '#8fc1cf', 150, 24, 31, 21);
    for (let i = 0; i < 12; i++) fill(context, '#d8eef4', 153 + i, 40 - i, 1, 1);
    plate(context, '#9b9e9b', 177, 56, 11, 11);
    fill(context, '#ffe79a', 182, 57, 5, 4);
    for (const x of [22, 42, 104, 158]) {
        disc(context, INK, x, 72, 10);
        disc(context, '#8b8f8d', x, 72, 5);
        fill(context, INK, x, 72, 1, 1);
    }
    return canvas;
};
