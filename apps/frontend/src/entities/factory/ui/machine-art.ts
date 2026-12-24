import { createCanvas, fill, noise, INK, plate, SHADOW, YELLOW, type Context } from '@/shared/lib/pixi/pixel-art';
import { LINE_GAP, MACHINE } from '@/shared/lib/pixi/machine-size';

/** The hopper and the antenna stand above the body, so the picture starts higher than the machine. */
export const MACHINE_RISE = 22;
const BODY = MACHINE_RISE;
export const LAMP = { working: '#5cca62', busy: '#ffd05e', stopped: '#d8442c' } as const;

interface Paint {
    base: string;
    /** The upper edge and the left one. */
    top: string;
    light: string;
    dark: string;
    deep: string;
}
const YELLOW_PAINT: Paint = { base: '#c49638', top: '#ffcc4a', light: '#e5ae45', dark: '#8a6a22', deep: '#7a5a1e' };
const TEAL_PAINT: Paint = { base: '#537d81', top: '#7fb0b3', light: '#669499', dark: '#38595d', deep: '#2f4c50' };
const BRICK_PAINT: Paint = { base: '#8d4431', top: '#c96a4c', light: '#a9553d', dark: '#64301f', deep: '#52261a' };
const BLUE_PAINT: Paint = { base: '#687896', top: '#9fb0cd', light: '#8292b1', dark: '#465370', deep: '#3b4660' };

/** Above the boxes: the body over the belt on two posts. Through its window the belt and the boxes are seen. */
const drawBody = ({ base, top, light, dark, deep }: Paint) => {
    const { width } = MACHINE;
    const { canvas, context } = createCanvas(width + 5, BODY + MACHINE.height + 5);
    fill(context, SHADOW, 5, BODY + 50, width, 5);
    fill(context, SHADOW, width, BODY + 6, 5, 44);

    plate(context, base, 0, BODY, width, 20);
    noise(context, [base, base, light, dark].map((color, index) => (index < 2 ? color : `${color}38`)), 1, BODY + 1, width - 2, 16, 3);
    fill(context, top, 1, BODY + 1, width - 2, 1);
    fill(context, light, 1, BODY + 1, 1, 18);
    fill(context, deep, 1, BODY + 17, width - 2, 1);
    fill(context, dark, width - 2, BODY + 1, 1, 17);
    fill(context, INK, 0, BODY + 18, width, 1);
    fill(context, base, 1, BODY + 19, width - 2, 1);
    fill(context, INK, 1, BODY + 20, width - 2, 1);
    // The body throws a shadow on the belt.
    fill(context, SHADOW, 2, BODY + 21, width - 4, 3);

    // The two posts and the lower part.
    for (const [x, color] of [[0, light], [width - 3, dark]] as const) {
        fill(context, INK, x, BODY + 20, 3, 30);
        fill(context, color, x + 1, BODY + 20, 1, 28);
    }
    fill(context, INK, 2, BODY + 42, width - 4, 1);
    fill(context, deep, 2, BODY + 43, width - 4, 5);
    fill(context, base, 1, BODY + 48, width - 2, 1);
    fill(context, INK, 0, BODY + 49, width, 1);
    for (const x of [4, width - 6]) fill(context, '#1a191866', x, BODY + 45, 2, 1);
    return { canvas, context };
};

const drawLamp = (context: Context, color: string) => {
    plate(context, color, 47, BODY + 4, 8, 7);
    fill(context, 'rgb(255 255 255 / 0.45)', 48, BODY + 5, 3, 1);
    fill(context, 'rgb(255 255 255 / 0.2)', 48, BODY + 5, 6, 2);
    fill(context, 'rgb(0 0 0 / 0.3)', 48, BODY + 9, 6, 1);
};

export const drawPacker = (lamp: string): HTMLCanvasElement => {
    const { canvas, context } = drawBody(YELLOW_PAINT);
    for (let stripe = 0; stripe < 7; stripe++) {
        [6, 5, 5, 4, 3].forEach((x, row) => fill(context, INK, x + stripe * 8, BODY + 12 + row, stripe === 6 ? 4 : 5, 1));
    }
    drawLamp(context, lamp);
    return canvas;
};

/** The hopper on top of the packer. It shakes while the packer works, so it is a picture of its own. */
export const drawHopper = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(29, 17);
    plate(context, '#777b7b', 0, 0, 29, 17);
    fill(context, '#a9adac', 1, 1, 27, 1);
    fill(context, '#a9adac', 1, 1, 1, 14);
    fill(context, '#5a5e5d', 1, 15, 27, 1);
    fill(context, '#5a5e5d', 27, 2, 1, 13);
    for (const x of [5, 12, 19]) {
        fill(context, '#454948', x, 3, 4, 10);
        fill(context, '#2f3231', x, 3, 4, 2);
        fill(context, '#8d9190', x, 13, 4, 1);
    }
    return canvas;
};
/** Top left corner of the hopper, from the corner of the machine. */
export const HOPPER = { x: 15, y: -10 };

/** The press under the body. Its rod is long, so it can come down to a box. */
export const drawPress = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(27, 26);
    fill(context, INK, 10, 0, 7, 23);
    fill(context, '#8f9391', 11, 0, 5, 23);
    fill(context, '#d3d5d4', 12, 0, 1, 23);
    plate(context, '#8d8d8a', 0, 21, 27, 5);
    fill(context, '#e6e6e3', 1, 22, 25, 1);
    return canvas;
};
/** The lifted press: only its plate looks out from under the body. */
export const PRESS = { x: 16, y: -1 };

/** An envelope on a blue body and an antenna. It lights up when it writes to the player. */
export const drawNotifier = (lamp: string, isWriting = false): HTMLCanvasElement => {
    const { canvas, context } = drawBody(BLUE_PAINT);
    // The antenna. Its tip has the color of the lamp.
    fill(context, INK, ANTENNA.x - 1, 4, 3, BODY - 3);
    fill(context, '#c3c6c8', ANTENNA.x, 4, 1, BODY - 4);
    plate(context, lamp, ANTENNA.x - 3, 0, 7, 6);
    fill(context, 'rgb(255 255 255 / 0.4)', ANTENNA.x - 2, 1, 3, 1);
    plate(context, '#54575a', ANTENNA.x - 4, BODY - 2, 9, 3);

    plate(context, isWriting ? '#ffffff' : '#dfe3ea', 5, BODY + 3, 24, 13);
    fill(context, isWriting ? '#cfe9ff' : '#b9c0cd', 6, BODY + 14, 22, 1);
    for (let i = 0; i < 11; i++) {
        const y = BODY + 4 + Math.round(i * 0.55);
        fill(context, '#5b6a88', 6 + i, y, 1, 1);
        fill(context, '#5b6a88', 27 - i, y, 1, 1);
    }
    for (let y = 6; y < 15; y += 3) fill(context, '#465370', 33, BODY + y, 6, 1);

    // The lens over the belt.
    plate(context, '#54575a', 23, BODY + 19, 13, 5);
    fill(context, '#8b8a82', 24, BODY + 20, 11, 1);
    plate(context, isWriting ? '#e8fbff' : '#9fd0e8', 26, BODY + 23, 7, 3);
    return canvas;
};
/** The tip of the antenna, from the left edge of the machine. */
export const ANTENNA = { x: 43 };

/** Radio waves around the tip of the antenna, one more arc in every frame. */
export const drawWaves = (): HTMLCanvasElement[] =>
    [1, 2, 3].map((arcs) => {
        const { canvas, context } = createCanvas(35, 18);
        for (let arc = 1; arc <= arcs; arc++) {
            const radius = 2 + arc * 5;
            for (let step = 0; step <= 40; step++) {
                const angle = Math.PI * (1.2 + (step / 40) * 0.6);
                const x = Math.round(17 + Math.cos(angle) * radius);
                fill(context, arc === arcs ? '#9fe0ff' : '#5fa9cf', x, Math.round(18 + Math.sin(angle) * radius), 1, 1);
            }
        }
        return canvas;
    });

/** Pieces of the scale on the scanner. */
export const SCAN_SCALE = 9;
/**
 * A dark screen and two lamps. Ready: green bars and the green lamp. While it gets its breath back, the red lamp is on
 * and a yellow scale fills up: `filled` of its pieces are lit.
 */
export const drawScanner = (isReady: boolean, filled = 0): HTMLCanvasElement => {
    const { canvas, context } = drawBody(TEAL_PAINT);
    plate(context, '#122b2a', 7, BODY + 3, 29, 13);
    if (isReady) [3, 6, 4, 8, 5, 7, 3, 6].forEach((height, index) => fill(context, '#6bdfc4', 10 + index * 3, BODY + 14 - height, 1, height));
    else {
        for (let piece = 0; piece < SCAN_SCALE; piece++) {
            const isLit = piece < filled;
            fill(context, isLit ? '#e5ae45' : '#24504b', 8 + piece * 3, BODY + 6, 2, 7);
            if (isLit) fill(context, '#ffdf8a', 8 + piece * 3, BODY + 6, 2, 2);
        }
    }
    for (const [x, color] of [[39, isReady ? '#6e2a20' : '#e8553a'], [47, isReady ? LAMP.working : '#2c5a30']] as const) {
        plate(context, color, x, BODY + 4, 8, 7);
        fill(context, 'rgb(255 255 255 / 0.35)', x + 1, BODY + 5, 3, 1);
    }
    // The head that the light comes from.
    plate(context, isReady ? '#d8fff4' : '#7fa9a2', 25, BODY + 18, 9, 5);
    return canvas;
};

/** The light falls on the box. Two hard steps, like all light here. */
export const drawBeam = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(29, 21);
    for (let y = 0; y < canvas.height; y++) {
        const half = 4 + Math.floor(y / 2);
        fill(context, 'rgb(112 235 214 / 0.35)', 14 - half, y, half * 2 + 1, 1);
        if (half > 6) fill(context, 'rgb(216 255 244 / 0.3)', 14 - half + 4, y, half * 2 - 7, 1);
    }
    return canvas;
};
export const BEAM = { x: 15, y: 21 };

/** Where things are drawn on the combiner, from the corner of the machine. */
export const COMBINER_ART = { rows: [54, 74], icon: 13, count: 23, gear: { x: 43, y: 52 }, product: { x: 29, y: 95 } } as const;
/** The same when the product leaves on the upper line: its way out is above the board. */
export const COMBINER_UP_ART = { ...COMBINER_ART, rows: [71, 91], gear: { x: 43, y: 69 }, product: { x: 29, y: 52 } } as const;

/** Stands on two lines at once: two windows, and between them a dark board that shows the recipe. */
export const drawCombiner = (lamp: string, isOutputUp = false): HTMLCanvasElement => {
    const { base, top, light, dark, deep } = BRICK_PAINT;
    const { width, height } = MACHINE;
    const { canvas, context } = createCanvas(width + 5, BODY + LINE_GAP + height + 5);
    const upper = drawBody(BRICK_PAINT).canvas;
    context.drawImage(upper, 0, LINE_GAP);
    context.drawImage(upper, 0, 0);
    // The middle joins both halves.
    const middle = BODY + 42;
    const long = LINE_GAP - 24;
    fill(context, SHADOW, width, middle, 5, long);
    plate(context, base, 0, middle, width, long + 1);
    noise(context, [base, base, `${light}38`, `${dark}38`], 1, middle + 1, width - 2, long - 1, 7);
    fill(context, top, 1, middle + 1, width - 2, 1);
    fill(context, light, 1, middle + 1, 1, long - 2);
    fill(context, dark, width - 2, middle + 1, 1, long - 1);
    fill(context, INK, 0, middle + long, width, 1);
    fill(context, base, 1, middle + long + 1, width - 2, 1);

    const board = middle + (isOutputUp ? 19 : 2);
    plate(context, '#262523', 3, board, width - 6, 41);
    fill(context, '#3a3835', 4, board + 20, 34, 1);
    // The place where the product comes out, and arrows to its line.
    const hatch = isOutputUp ? middle : middle + 43;
    plate(context, deep, 16, hatch, 27, 19);
    for (const x of [6, 46]) {
        for (let i = 0; i < 4; i++) fill(context, YELLOW, x + i, isOutputUp ? hatch + 9 - i : hatch + 6 + i, 7 - i * 2, 1);
        fill(context, YELLOW, x + 2, isOutputUp ? hatch + 10 : hatch + 3, 3, 3);
    }
    // Vents and the lamp on the upper head.
    for (let i = 0; i < 4; i++) {
        fill(context, deep, 6, BODY + 5 + i * 3, 30, 1);
        fill(context, light, 6, BODY + 6 + i * 3, 30, 1);
    }
    drawLamp(context, lamp);
    // Two short pipes let the steam out.
    for (const x of [8, 18]) {
        plate(context, '#777b7b', x, BODY - 7, 7, 8);
        fill(context, '#a9adac', x + 1, BODY - 6, 1, 6);
        fill(context, INK, x + 2, BODY - 6, 3, 1);
    }
    return canvas;
};

/** The gear turns while the combiner works. */
export const drawGears = (): HTMLCanvasElement[] =>
    [0, 1].map((turn) => {
        const { canvas, context } = createCanvas(13, 13);
        const teeth = turn === 0 ? [[5, 0], [5, 10], [0, 5], [10, 5]] : [[1, 1], [9, 1], [1, 9], [9, 9]];
        for (const [x, y] of teeth) fill(context, '#8f9391', x!, y!, 3, 3);
        fill(context, '#8f9391', 3, 2, 7, 9);
        fill(context, '#8f9391', 2, 3, 9, 7);
        fill(context, '#c3c6c8', 3, 2, 6, 1);
        fill(context, '#c3c6c8', 2, 3, 1, 5);
        fill(context, '#262523', 5, 5, 3, 3);
        return canvas;
    });

/** A place for a machine: a dashed frame with a plus. */
export const drawEmptySlot = (color: string): HTMLCanvasElement => {
    const { width, height } = MACHINE;
    const { canvas, context } = createCanvas(width, height);
    for (let x = 0; x < width; x += 7) {
        fill(context, color, x, 0, Math.min(4, width - x), 2);
        fill(context, color, x, height - 2, Math.min(4, width - x), 2);
    }
    for (let y = 0; y < height; y += 7) {
        fill(context, color, 0, y, 2, Math.min(4, height - y));
        fill(context, color, width - 2, y, 2, Math.min(4, height - y));
    }
    const middle = Math.floor(width / 2);
    fill(context, color, middle - 3, 9, 7, 1);
    fill(context, color, middle, 6, 1, 7);
    return canvas;
};

/** A place that lights up for the machine in the hands of the player. */
export const drawTargetSlot = (): HTMLCanvasElement => {
    const canvas = drawEmptySlot('#fff0b8');
    const context = canvas.getContext('2d')!;
    context.globalCompositeOperation = 'destination-over';
    fill(context, '#ffcc5766', 0, 0, canvas.width, canvas.height);
    return canvas;
};
