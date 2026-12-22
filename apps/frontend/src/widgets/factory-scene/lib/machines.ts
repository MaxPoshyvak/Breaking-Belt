import { createCanvas, fill, noise, INK, plate, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';
import { MACHINE } from './layout';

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
