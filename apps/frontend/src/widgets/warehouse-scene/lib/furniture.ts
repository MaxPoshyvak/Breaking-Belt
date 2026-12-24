import type { EventType } from '@my-app/types';
import { drawGoods } from '@/entities/belt-event';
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
import { createRandom } from '@/shared/lib/random';
import type { Season } from '@/shared/lib/season';
import { BAY, bayHeight, bayRows, INTAKE_HEIGHT, MARKET, PIPE_WIDTH, SAFE, SORTER, STAND, TRUCK, VAN, WORKBENCH, type WarehouseLayout } from './layout';
import { drawSnowyRoad, EDGE } from './winter';

const FLOOR = ['#6b6862', '#706d66', '#65625c', '#5e5b56'];
const ROAD = ['#454750', '#494b55', '#41434b', '#3c3e46'];
const WALL_BOTTOM = 62;

/** The brick wall behind the rack. */
const drawWall = (context: Context, width: number) => {
    fill(context, '#5d3021', 0, 0, width, WALL_BOTTOM);
    for (let row = 0; row * 7 < WALL_BOTTOM; row++) {
        for (let x = -(row % 2) * 7; x < width; x += 14) {
            const from = Math.max(0, x);
            const long = Math.min(width, x + 13) - from;
            fill(context, (row * 5 + x) % 3 ? '#7d4632' : '#87503a', from, row * 7, long, 6);
            fill(context, '#955c43', from, row * 7, long, 1);
        }
    }
    fill(context, INK, 0, WALL_BOTTOM, width, 1);
    fill(context, SHADOW, 0, WALL_BOTTOM + 1, width, 5);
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

/** Light of a lamp on the floor, in hard steps. */
const drawLightSpot = (context: Context, x: number, y: number, half: number) => {
    for (const share of [1, 0.74, 0.48]) {
        const wide = Math.round(half * share);
        const tall = Math.round(half * share * 0.42);
        for (let row = -tall; row <= tall; row++) {
            const width = Math.round(wide * Math.sqrt(1 - (row / (tall + 0.5)) ** 2));
            fill(context, 'rgb(255 226 160 / 0.055)', x - width, y + row, width * 2, 1);
        }
    }
};

const drawFloor = (context: Context, { indoor, isTall }: WarehouseLayout) => {
    const { width, height } = indoor;
    noise(context, FLOOR, 0, 0, width, height, 11);
    const random = createRandom(71);
    for (let y = WALL_BOTTOM; y < height; y += 40) {
        for (let x = 0; x < width; x += 40) {
            // Slabs are not all of the same age.
            const tone = random();
            if (tone > 0.62) fill(context, tone > 0.8 ? 'rgb(0 0 0 / 0.06)' : 'rgb(255 240 210 / 0.05)', x, y, 40, 40);
            fill(context, '#57544e', x, y, 40, 1);
            fill(context, '#57544e', x, y, 1, 40);
            fill(context, 'rgb(255 255 255 / 0.06)', x + 1, y + 1, 39, 1);
            if (random() > 0.82) {
                const from = x + 6 + Math.floor(random() * 20);
                for (let i = 0; i < 9; i++) fill(context, '#524f49', from + i, y + 12 + Math.floor(i * 0.8 + random() * 2), 1, 1);
            }
        }
    }
    const lamps = isTall ? ([[width - 48, 104, 60], [width - 48, 254, 60]] as const) : ([[70, 262, 74], [196, 262, 74], [312, 262, 66]] as const);
    for (const [x, y, half] of lamps) drawLightSpot(context, x, y, half);
};

/** From this height on, the things on the lower floor are not cut off. */
const TALL = 430;

/** A drum with a stripe. */
const drawBarrel = (context: Context, x: number, y: number, color: string, light: string) => {
    fill(context, SHADOW, x + 3, y + 21, 16, 3);
    plate(context, color, x, y, 15, 23);
    fill(context, light, x + 2, y + 1, 2, 21);
    fill(context, 'rgb(0 0 0 / 0.25)', x + 11, y + 1, 3, 21);
    for (const row of [6, 15]) fill(context, INK, x + 1, y + row, 13, 1);
    fill(context, '#e6d9b8', x + 1, y + 9, 13, 4);
    fill(context, INK, x + 6, y + 10, 3, 2);
};

const drawCrates = (context: Context, x: number, y: number) => {
    fill(context, SHADOW, x + 4, y + 22, 48, 4);
    for (const [left, top] of [[0, 0], [25, 0], [11, -23]] as const) {
        plate(context, '#a8744a', x + left, y + top, 24, 24);
        fill(context, '#cf9864', x + left + 1, y + top + 1, 22, 1);
        plate(context, '#8b6240', x + left + 3, y + top + 4, 18, 16);
        for (let i = 0; i < 14; i++) fill(context, '#b98253', x + left + 5 + i, y + top + 5 + i, 2, 1);
        fill(context, '#7d5638', x + left + 1, y + top + 22, 22, 1);
    }
};

/** White paint on the road, worn by wheels. */
const drawPaint = (context: Context, x: number, y: number, width: number, height: number, seed: number) => {
    const random = createRandom(seed);
    for (let row = y; row < y + height; row++) {
        for (let column = x; column < x + width; column++) {
            if (random() > 0.16) fill(context, 'rgb(226 220 204 / 0.62)', column, row, 1, 1);
        }
    }
};

const drawRoad = (context: Context, width: number, height: number, { isTall, indoor, truck }: WarehouseLayout) => {
    const road = isTall ? { x: 0, y: indoor.height } : { x: indoor.width, y: 0 };
    noise(context, ROAD, road.x, road.y, width - road.x, height - road.y, 13);
    const { x, y } = truck;
    const { width: long, height: tall } = TRUCK;
    // The place of the truck and the way out.
    drawPaint(context, x - (isTall ? 6 : 8), y - 2, 2, tall + 6, 3);
    drawPaint(context, x - (isTall ? 6 : 8), y + tall + 4, long + (isTall ? 8 : 16), 2, 5);
    // On a phone there are buttons instead of these arrows.
    for (let left = x + long + 26; left < width && !isTall; left += 34) {
        for (let i = 0; i < 6; i++) drawPaint(context, left + i, y + 58 - i, 4, 1, left + i);
        for (let i = 0; i < 6; i++) drawPaint(context, left + i, y + 47 + i, 4, 1, left + i + 9);
    }
    const random = createRandom(19);
    for (let i = 0; i < 5; i++) {
        disc(context, 'rgb(20 20 24 / 0.2)', x + 24 + Math.floor(random() * 120), y + tall - 6 + Math.floor(random() * 8), 2 + Math.floor(random() * 4));
    }
    if (isTall) {
        for (let left = 0; left < width; left += 12) {
            fill(context, '#e0a838', left, road.y, 6, EDGE);
            fill(context, '#f3c761', left, road.y, 6, 1);
            fill(context, INK, left + 6, road.y, 6, EDGE);
        }
        fill(context, SHADOW, 0, road.y + EDGE, width, 3);
        return;
    }
    for (let top = 0; top < height; top += 12) {
        fill(context, '#e0a838', road.x, top, EDGE, 6);
        fill(context, '#f3c761', road.x, top, EDGE, 1);
        fill(context, INK, road.x, top + 6, EDGE, 6);
    }
    fill(context, SHADOW, road.x + EDGE, 0, 3, height);
};

/** Boxes from the factory fly up through this pipe to their shelves. */
const drawPipe = (context: Context, { pipe, rack, sorter }: WarehouseLayout) => {
    const { x, top, bottom } = pipe;
    const width = PIPE_WIDTH;
    const rackEnd = rack.x + BAY.width * rack.columns;
    fill(context, SHADOW, x + width, top + 6, 3, bottom - top - 6);
    plate(context, '#7d8488', x, top, width, bottom - top);
    fill(context, '#b7bdc0', x + 2, top + 1, 1, bottom - top - 2);
    fill(context, '#565c60', x + width - 3, top + 1, 2, bottom - top - 2);
    // The bend to the rack.
    plate(context, '#7d8488', rackEnd - 1, top, x + width - rackEnd + 1, 10);
    fill(context, '#b7bdc0', rackEnd, top + 2, 8, 1);
    // The bend from the sorter.
    const from = sorter.x + SORTER.width - 1;
    fill(context, SHADOW, from, bottom, x + width - from, 3);
    plate(context, '#7d8488', from, bottom - 10, x + width - from, 10);
    fill(context, '#b7bdc0', from, bottom - 8, x + 2 - from, 1);
    fill(context, '#565c60', from, bottom - 3, x + width - from - 1, 2);
    for (let y = top + 24; y < bottom - 10; y += 46) {
        plate(context, '#5f666a', x - 1, y, width + 2, 5);
        fill(context, '#8f979b', x, y + 1, width, 1);
    }
};

/** Everything in the warehouse that never moves: the wall, the floor, the road and the belt from the factory. */
export const drawYard = (width: number, height: number, season: Season | null, layout: WarehouseLayout): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(width, height);
    const { isTall, isFloorEmpty, indoor, rack, forklift, intake } = layout;
    drawFloor(context, layout);
    drawWall(context, indoor.width);
    drawRoad(context, width, height, layout);
    if (season === 'newYear') drawSnowyRoad(context, width, height, layout);

    fill(context, SHADOW, rack.x + 6, rack.y + rack.height, BAY.width * rack.columns, 6);
    drawPipe(context, layout);
    // On a phone the New Year tree takes its place.
    if (!isTall || season !== 'newYear') drawForklift(context, forklift.x, forklift.y);
    // Taller windows show more of the floor, so there is something on it.
    if (height > TALL && isFloorEmpty) {
        const floorY = intake.y + 66;
        drawBarrel(context, 24, floorY, '#3f6f86', '#6fa2b8');
        drawBarrel(context, 42, floorY + 4, '#a4452f', '#d0705a');
        drawCrates(context, 96, floorY + 20);
        drawBarrel(context, 338, floorY - 2, '#3f6f86', '#6fa2b8');
    }

    const { y, width: length } = intake;
    const belt = INTAKE_HEIGHT;
    fill(context, SHADOW, 0, y + belt, length + 3, 4);
    fill(context, INK, 0, y, length, belt);
    fill(context, '#969286', 0, y + 1, length - 1, 3);
    fill(context, '#6f6c62', 0, y + belt - 4, length - 1, 3);
    for (let x = 6; x < length; x += 24) {
        fill(context, '#55544f', x, y + 2, 1, 1);
        fill(context, '#44423c', x, y + belt - 3, 1, 1);
    }
    return canvas;
};

/** The end of the belt: boxes go in under the rubber curtain and up into the pipe. */
export const drawSorter = (isBusy: boolean): HTMLCanvasElement => {
    const { width, height } = SORTER;
    const { canvas, context } = createCanvas(width + 5, height + 5);
    fill(context, SHADOW, 5, height, width, 5);
    fill(context, SHADOW, width, 8, 5, height - 8);
    plate(context, '#4f7a80', 0, 0, width, height);
    noise(context, ['#4f7a80', '#4f7a80', '#547f85', '#4a7379'], 1, 1, width - 2, height - 2, 7);
    fill(context, '#86b3b7', 1, 1, width - 2, 1);
    fill(context, '#86b3b7', 1, 1, 1, height - 2);
    fill(context, '#335358', 1, height - 7, width - 2, 6);
    fill(context, '#335358', width - 3, 2, 2, height - 9);
    // The entrance with a curtain.
    fill(context, INK, 0, 12, 13, 26);
    fill(context, '#1d1d1f', 0, 13, 12, 24);
    for (let x = 0; x < 12; x += 3) fill(context, '#3f4144', x, 13, 2, 15 + ((x * 5) % 4));
    // An arrow up and the lamp.
    plate(context, '#1f3437', 17, 12, 19, 21);
    const arrow = isBusy ? '#8ff0d8' : '#3f8f84';
    for (let i = 0; i < 6; i++) fill(context, arrow, 26 - i, 15 + i, i * 2 + 1, 1);
    fill(context, arrow, 24, 21, 5, 8);
    plate(context, isBusy ? '#ffd05e' : '#5cca62', width - 13, 3, 8, 6);
    return canvas;
};

/** The shine inside the pipe when a box flies through it. */
export const drawPipeLight = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(PIPE_WIDTH - 2, 14);
    fill(context, 'rgb(255 208 94 / 0.3)', 0, 0, canvas.width, 14);
    fill(context, 'rgb(255 208 94 / 0.55)', 0, 3, canvas.width, 8);
    fill(context, 'rgb(255 240 184 / 0.8)', 1, 5, canvas.width - 2, 4);
    return canvas;
};

/** A bay that waits for its first boxes: a cobweb, a bucket, a roll of rope and an old box. */
const drawForgotten = (context: Context, width: number, beam: number) => {
    const web = 'rgb(206 212 220 / 0.38)';
    const right = width - 4;
    for (let i = 0; i < 15; i++) {
        fill(context, web, right - i, beam + Math.round(i * 0.35), 1, 1);
        fill(context, web, right - Math.round(i * 0.35), beam + i, 1, 1);
        fill(context, web, right - Math.round(i * 0.72), beam + Math.round(i * 0.72), 1, 1);
    }
    for (const ring of [6, 11]) {
        for (let i = 0; i <= ring; i++) fill(context, web, right - i, beam + Math.round(Math.sqrt(ring * ring - i * i) * 0.92), 1, 1);
    }
    const floor = beam + 16;
    plate(context, '#6d8794', 12, floor - 13, 14, 13);
    fill(context, '#93b0bd', 13, floor - 12, 12, 1);
    fill(context, '#46606c', 22, floor - 11, 3, 10);
    plate(context, '#7d5638', 34, floor - 9, 24, 9);
    fill(context, '#a8744a', 35, floor - 8, 22, 1);
    for (const [y, half] of [[floor - 5, 9], [floor - 9, 8], [floor - 13, 7]] as const) {
        plate(context, '#b9935a', 80 - half, y, half * 2 + 1, 5);
        for (let x = 82 - half; x < 79 + half; x += 3) fill(context, '#8a6a3c', x, y + 1, 1, 3);
    }
};

/** One bay of the rack. The bays touch each other, so together they are one thing. */
export const drawBay = (label: string, count: string, font: string, bays: number): HTMLCanvasElement => {
    const { width, label: beam } = BAY;
    const height = bayHeight(bays);
    const boards = bayRows(bays) === 1 ? [height - 5] : [beam + 32, height - 5];
    const { canvas, context } = createCanvas(width + 1, height + 1);
    fill(context, INK, 0, 0, width + 1, height + 1);
    fill(context, '#26262b', 4, beam, width - 7, height - beam);
    fill(context, '#1d1d21', 4, beam, width - 7, 5);
    // The label is painted on the beam.
    fill(context, '#3d5471', 1, 1, width - 1, beam - 1);
    fill(context, '#5a7ba3', 1, 1, width - 1, 1);
    fill(context, '#2b3d54', 1, beam - 2, width - 1, 1);
    context.drawImage(drawText(label, font), 4, 1);
    if (count) {
        const number = drawText(count, font, YELLOW);
        context.drawImage(number, width - 3 - number.width, 1);
    }
    for (const y of boards) {
        fill(context, '#ffb04d', 4, y, width - 7, 1);
        fill(context, '#dd8630', 4, y + 1, width - 7, 2);
        fill(context, '#7e4614', 4, y + 3, width - 7, 1);
    }
    if (!label) drawForgotten(context, width, beam);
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

/** A board on legs with two gold frames. A frame without a picture waits for one. */
export const drawStand = (types: readonly EventType[]): HTMLCanvasElement => {
    const { width, height, frames } = STAND;
    const { canvas, context } = createCanvas(width + 4, height + 4);
    fill(context, SHADOW, 4, height, width - 4, 3);
    for (const x of [5, width - 11]) plate(context, '#6b4528', x, 30, 6, height - 30);
    plate(context, '#2f4f4b', 0, 0, width, 35);
    noise(context, ['#2f4f4b', '#2f4f4b', '#33544f', '#2b4945'], 1, 1, width - 2, 33, 31);
    fill(context, '#4c746e', 1, 1, width - 2, 1);
    fill(context, '#1f3633', 1, 32, width - 2, 2);
    for (let index = 0; index < frames; index++) {
        const x = 3 + index * 25;
        plate(context, '#c9a23f', x, 5, 23, 23);
        fill(context, '#f3d57a', x + 1, 6, 21, 1);
        fill(context, '#f3d57a', x + 1, 6, 1, 21);
        fill(context, '#8a6a22', x + 1, 26, 21, 1);
        fill(context, '#8a6a22', x + 21, 7, 1, 20);
        fill(context, INK, x + 2, 7, 19, 19);
        const type = types[index];
        fill(context, type ? '#ece4d0' : '#26262b', x + 3, 8, 17, 17);
        if (!type) continue;
        const picture = drawGoods({ type, scanned: false, packed: false });
        context.drawImage(picture, x + 3 + Math.floor((17 - picture.width) / 2), 8 + Math.floor((17 - picture.height) / 2));
    }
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

/** The eyes of the dealer. */
export const drawEyes = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(7, 2);
    fill(context, YELLOW, 0, 0, 2, 2);
    fill(context, YELLOW, 5, 0, 2, 2);
    return canvas;
};
/** Their place, from the corner of the stall. */
export const EYES = { x: Math.floor(MARKET.width / 2) - 7, y: 35 };

/** The black market: a dark stall with a lamp. Goods are put on the counter. */
export const drawMarket = (label: string, offer: string, font: string): HTMLCanvasElement => {
    const { width, height } = MARKET;
    const { canvas, context } = createCanvas(width + 6, height + 4);
    fill(context, SHADOW, 6, height, width, 4);
    plate(context, '#3f2f39', 3, 10, width - 6, height - 10);
    fill(context, '#1c141a', 7, 26, width - 14, 26);
    // Goods without papers on the back wall.
    for (const [x, w, h, color] of [[14, 13, 9, '#33262f'], [30, 9, 13, '#3a2b35'], [42, 15, 7, '#33262f'], [118, 11, 11, '#3a2b35']] as const) {
        fill(context, color, x, 52 - h, w, h);
        fill(context, '#4a3843', x, 52 - h, w, 1);
    }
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
    fill(context, '#4a3c4a', dealer - 8, 42, 17, 10);
    fill(context, '#5f4e5e', dealer - 8, 42, 17, 1);
    disc(context, INK, dealer, 36, 7);
    disc(context, '#5a4a59', dealer, 36, 6);
    fill(context, '#6f5d6d', dealer - 4, 31, 5, 1);
    // The eyes move, so the scene draws them.
    fill(context, '#1c141a', dealer - 4, 34, 9, 5);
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
        fill(context, stripe % 2 ? '#8c2f3a' : '#e8dcc2', x, 13, wide, 10);
        fill(context, stripe % 2 ? '#8c2f3a' : '#e8dcc2', x + 1, 23, wide - 2, 2);
        fill(context, 'rgb(0 0 0 / 0.22)', x, 21, wide, 2);
    }
    context.drawImage(drawSign(label, font, { minWidth: width }), 0, 0);
    return canvas;
};

/** Middles of the wheels, from the left end of the truck. */
export const WHEELS = [22, 42, 104, 158].map((x) => ({ x, y: 72 }));
/** The inside of the trailer. */
const HOLD = { x: 6, y: 8, width: 122, height: 51 };

/** The truck, empty and without wheels: they turn. */
export const drawTruck = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(TRUCK.width + 4, TRUCK.height);
    fill(context, SHADOW, 4, 76, TRUCK.width, 7);
    // The trailer.
    plate(context, '#54585a', 1, 60, 132, 10);
    fill(context, '#70757a', 2, 61, 130, 1);
    for (let x = 8; x < 128; x += 15) fill(context, x % 2 ? '#d8442c' : '#ffb347', x, 65, 3, 2);
    plate(context, '#8f9391', 1, 4, 132, 60);
    fill(context, '#b2b6b4', 2, 6, 1, 56);
    fill(context, '#737775', 130, 6, 2, 56);
    plate(context, '#262524', 5, 8, 124, 52);
    for (let x = 16; x < 128; x += 10) fill(context, '#302f2d', x, 9, 1, 50);
    fill(context, '#1d1c1b', 6, 9, 122, 4);
    fill(context, '#6b4e35', 6, 57, 122, 2);
    plate(context, '#a4a8a5', 0, 0, 134, 6);
    fill(context, '#c9cdca', 1, 1, 132, 1);
    // The cab.
    fill(context, INK, 132, 58, 8, 7);
    plate(context, '#c65e2a', 138, 20, 45, 47);
    noise(context, ['#c65e2a', '#c65e2a', '#cb632e', '#c05926'], 139, 21, 43, 45, 5);
    fill(context, '#ff8a42', 144, 21, 38, 1);
    fill(context, '#8c3f19', 139, 63, 43, 3);
    fill(context, '#9c481d', 180, 22, 2, 42);
    fill(context, '#8c3f19', 149, 46, 1, 18);
    fill(context, '#5a2810', 153, 50, 6, 2);
    fill(context, '#f4e6c4', 150, 55, 27, 2);
    plate(context, '#868a89', 138, 8, 6, 30);
    fill(context, '#b2b6b4', 139, 9, 1, 28);
    fill(context, INK, 139, 8, 4, 1);
    plate(context, '#8fc1cf', 150, 24, 31, 21);
    fill(context, '#a9d4df', 151, 25, 29, 3);
    // The driver waits.
    fill(context, '#3f5a66', 163, 37, 13, 7);
    disc(context, '#3f5a66', 169, 34, 4);
    fill(context, '#2f444e', 164, 31, 11, 2);
    for (let i = 0; i < 12; i++) fill(context, '#e4f4f8', 153 + i, 40 - i, 1, 1);
    for (let i = 0; i < 6; i++) fill(context, '#e4f4f8', 156 + i, 42 - i, 1, 1);
    plate(context, '#9b9e9b', 177, 56, 11, 11);
    fill(context, '#ffe79a', 182, 57, 5, 4);
    return canvas;
};

/** One wheel in four turns, so that it rolls. */
export const drawWheels = (): HTMLCanvasElement[] =>
    [0, 1, 2, 3].map((turn) => {
        const { canvas, context } = createCanvas(23, 23);
        disc(context, INK, 11, 11, 10);
        disc(context, '#2b2a2b', 11, 11, 9);
        disc(context, INK, 11, 11, 6);
        disc(context, '#8b8f8d', 11, 11, 5);
        disc(context, '#aeb2b0', 10, 10, 3);
        for (let bolt = 0; bolt < 4; bolt++) {
            const angle = ((bolt + turn / 4) / 4) * Math.PI * 2;
            fill(context, INK, 11 + Math.round(Math.cos(angle) * 4), 11 + Math.round(Math.sin(angle) * 4), 1, 1);
        }
        fill(context, INK, 11, 11, 1, 1);
        return canvas;
    });

/** The roller door of the trailer. It is drawn whole and shown from the top. */
export const drawShutter = (): HTMLCanvasElement => {
    const { width, height } = HOLD;
    const { canvas, context } = createCanvas(width, height);
    for (let y = 0; y < height; y += 5) {
        fill(context, '#8d928f', 0, y, width, 5);
        fill(context, '#b4b9b6', 0, y, width, 1);
        fill(context, '#6b706d', 0, y + 4, width, 1);
    }
    // The sign of the factory: a box on a belt.
    plate(context, '#c98f58', 53, 11, 17, 15);
    fill(context, '#f0a864', 54, 12, 15, 1);
    fill(context, '#dfc085', 60, 12, 3, 13);
    fill(context, INK, 40, 27, 43, 7);
    fill(context, '#383737', 41, 28, 41, 5);
    for (const x of [47, 57, 67, 77]) for (let i = 0; i < 3; i++) {
        fill(context, '#c49638', x + i, 28 + i, 1, 1);
        fill(context, '#c49638', x + i, 32 - i, 1, 1);
    }
    fill(context, INK, 0, height - 2, width, 2);
    fill(context, INK, 54, height - 5, 14, 2);
    return canvas;
};
export const SHUTTER = { x: HOLD.x, y: HOLD.y, height: HOLD.height };

/** A mouse that lives under the rack. */
export const drawMouse = (): HTMLCanvasElement[] =>
    [0, 1].map((step) => {
        const { canvas, context } = createCanvas(17, 8);
        fill(context, SHADOW, 5, 7, 10, 1);
        fill(context, INK, 5, 2, 9, 5);
        fill(context, INK, 4, 3, 12, 3);
        fill(context, '#9a938c', 5, 3, 9, 3);
        fill(context, '#b9b2a9', 6, 3, 5, 1);
        fill(context, INK, 10, 0, 4, 3);
        fill(context, '#e0a5a0', 11, 1, 2, 2);
        fill(context, INK, 13, 4, 1, 1);
        fill(context, '#e0a5a0', 15, 5, 1, 1);
        fill(context, '#c98f8a', 0, 4 - step, 4, 1);
        fill(context, INK, step ? 6 : 7, 7, 1, 1);
        fill(context, INK, step ? 12 : 11, 7, 1, 1);
        return canvas;
    });

/** Middles of the wheels of the second truck, from its left end. */
export const VAN_WHEELS = [18, 66].map((x) => ({ x, y: 32 }));

/** The second truck: small and green, closed on all sides, with a list of orders on its wall. */
export const drawVan = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(VAN.width + 3, VAN.height);
    fill(context, SHADOW, 3, 35, VAN.width, 4);
    // The body.
    plate(context, '#54585a', 1, 28, 80, 6);
    plate(context, '#4f7a4a', 0, 2, 56, 29);
    noise(context, ['#4f7a4a', '#4f7a4a', '#54804f', '#4a7345'], 1, 3, 54, 27, 23);
    fill(context, '#86b37e', 1, 3, 54, 1);
    fill(context, '#86b37e', 1, 3, 1, 27);
    fill(context, '#33552f', 1, 27, 54, 3);
    fill(context, '#33552f', 54, 4, 1, 26);
    plate(context, '#86b37e', 0, 0, 57, 4);
    // The list: three lines and a check mark.
    plate(context, '#ece4d0', 19, 7, 17, 18);
    plate(context, '#c98f58', 24, 5, 7, 4);
    for (const y of [12, 16, 20]) {
        fill(context, '#8d8776', 26, y, 7, 1);
        fill(context, y === 20 ? '#c49638' : '#3f8f47', 22, y - 1, 2, 2);
    }
    // The cab.
    plate(context, '#4f7a4a', 55, 9, 26, 22);
    fill(context, '#86b37e', 56, 10, 24, 1);
    fill(context, '#33552f', 56, 27, 24, 3);
    plate(context, '#8fc1cf', 62, 12, 17, 10);
    fill(context, '#a9d4df', 63, 13, 15, 2);
    fill(context, '#3f5a66', 69, 17, 6, 4);
    for (let i = 0; i < 6; i++) fill(context, '#e4f4f8', 64 + i, 19 - i, 1, 1);
    fill(context, '#23401f', 60, 24, 4, 1);
    plate(context, '#9b9e9b', 77, 25, 7, 7);
    fill(context, '#ffe79a', 80, 26, 3, 3);
    return canvas;
};

export const drawVanWheels = (): HTMLCanvasElement[] =>
    [0, 1].map((turn) => {
        const { canvas, context } = createCanvas(15, 15);
        disc(context, INK, 7, 7, 6);
        disc(context, '#2b2a2b', 7, 7, 5);
        disc(context, INK, 7, 7, 3);
        disc(context, '#8b8f8d', 7, 7, 2);
        const [x, y] = turn ? [1, 1] : [0, 1];
        fill(context, INK, 7 + x, 7 - y, 1, 1);
        fill(context, INK, 7 - x, 7 + y, 1, 1);
        return canvas;
    });
