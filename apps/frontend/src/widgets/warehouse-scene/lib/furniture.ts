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
} from '@/shared/lib/pixi/pixel-art';
import { INTAKE, MARKET, SAFE, safeBox, SHELF, TRUCK, YARD_WIDTH } from './layout';

const FLOOR = ['#656665', '#696a69', '#606160', '#5b5c5b'];
const ROAD = ['#484848', '#4b4b4b', '#444444', '#404040'];
const SIGN_HEIGHT = 15;

/** The floor, the road and the belt from the factory. */
export const drawYard = (width: number, height: number): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(width, height);
    noise(context, FLOOR, 0, 0, YARD_WIDTH, height, 11);
    for (let x = 0; x < YARD_WIDTH; x += 40) fill(context, '#585958', x, 0, 1, height);
    for (let y = 0; y < height; y += 40) fill(context, '#585958', 0, y, YARD_WIDTH, 1);
    noise(context, ROAD, YARD_WIDTH, 0, width - YARD_WIDTH, height, 13);
    for (let y = 0; y < height; y += 12) {
        fill(context, '#c49638', YARD_WIDTH, y, 9, 6);
        fill(context, INK, YARD_WIDTH, y + 6, 9, 6);
    }

    const { y, width: length, height: belt } = INTAKE;
    fill(context, SHADOW, 0, y + belt, length + 3, 4);
    fill(context, INK, 0, y, length, belt);
    fill(context, '#969286', 0, y + 1, length - 1, 3);
    fill(context, '#6f6c62', 0, y + belt - 4, length - 1, 3);
    return canvas;
};

/** An empty shelf with its sign. */
export const drawShelf = (label: string, count: string, font: string): HTMLCanvasElement => {
    const { width, height } = SHELF;
    const { canvas, context } = createCanvas(width + 5, height + 4);
    fill(context, SHADOW, 5, height, width, 4);
    fill(context, INK, 0, 0, width, height);
    fill(context, '#363a42', 4, SIGN_HEIGHT, width - 8, height - SIGN_HEIGHT - 2);
    fill(context, '#1f1f20', 4, SIGN_HEIGHT + 7, width - 8, height - SIGN_HEIGHT - 14);
    for (const y of [SIGN_HEIGHT + 29, SIGN_HEIGHT + 54]) {
        fill(context, '#ff9d2e', 4, y, width - 8, 1);
        fill(context, '#ce7828', 4, y + 1, width - 8, 1);
        fill(context, '#7e4614', 4, y + 2, width - 8, 1);
    }
    for (const x of [1, width - 4]) {
        fill(context, '#3d5471', x, SIGN_HEIGHT, 3, height - SIGN_HEIGHT - 1);
        fill(context, '#5a7ba3', x, SIGN_HEIGHT, 1, height - SIGN_HEIGHT - 1);
    }
    context.drawImage(drawSign(label, font, { value: count, minWidth: width }), 0, 0);
    return canvas;
};

/** Middle of a box on a shelf, from the top left corner of the shelf. */
export const shelfBox = (index: number) => ({
    x: 15 + (index % SHELF.perRow) * 22,
    y: SIGN_HEIGHT + (index < SHELF.perRow ? 20 : 45),
});

export const drawSafe = (label: string, count: string, font: string): HTMLCanvasElement => {
    const { width, height } = SAFE;
    const { canvas, context } = createCanvas(width + 5, height + 4);
    fill(context, SHADOW, 5, height, width, 4);
    plate(context, '#4c5258', 0, 0, width, height);
    fill(context, '#5f666d', 1, SIGN_HEIGHT, width - 2, 1);
    for (let place = 0; place < 3; place++) {
        const { x, y } = safeBox(place);
        plate(context, '#2a2e36', x - 16, y - 22, 32, 44);
        disc(context, '#6d7280', x, y, 6);
        disc(context, '#2a2e36', x, y, 5);
    }
    context.drawImage(drawSign(label, font, { value: count, minWidth: width }), 0, 0);
    return canvas;
};

export const drawMarket = (label: string, offer: string, font: string): HTMLCanvasElement => {
    const { width, height } = MARKET;
    const { canvas, context } = createCanvas(width + 6, height + 4);
    fill(context, SHADOW, 6, height, width, 4);
    plate(context, '#3f2f39', 0, 0, width, height);
    for (let x = 1, stripe = 0; x < width + 5; x += 8, stripe++) {
        const wide = Math.min(8, width + 5 - x);
        fill(context, stripe % 2 ? '#7a2c33' : '#d9cdb8', x, SIGN_HEIGHT, wide, 12);
        fill(context, 'rgb(0 0 0 / 0.25)', x, SIGN_HEIGHT + 11, wide, 1);
    }
    fill(context, INK, 0, SIGN_HEIGHT + 12, width + 5, 1);
    fill(context, '#19151a', 8, 31, width - 16, 20);
    // The dealer.
    const middle = Math.floor(width / 2);
    fill(context, '#3a343c', middle - 6, 42, 13, 9);
    disc(context, '#554c56', middle, 38, 6);
    fill(context, YELLOW, middle - 3, 36, 2, 2);
    fill(context, YELLOW, middle + 2, 36, 2, 2);
    plate(context, '#6b4a30', 4, 51, width - 8, 9);
    fill(context, '#8f6440', 5, 52, width - 10, 1);
    const text = drawText(offer, font, YELLOW);
    context.drawImage(text, Math.floor((width - text.width) / 2), 63);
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
