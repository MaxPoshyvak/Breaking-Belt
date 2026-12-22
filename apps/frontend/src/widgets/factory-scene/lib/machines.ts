import { CREAM, createCanvas, disc, fill, INK, plate, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';
import { ARM_BASE, MACHINE } from './layout';

/** The hopper and the antenna stand above the body, so the picture starts higher than the machine. */
export const MACHINE_RISE = 10;
export const LAMP = { working: '#5cca62', stopped: '#d8442c' } as const;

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

/** The body of a machine: a box over the belt on two posts. Through its window the belt and the boxes are seen. */
const drawBody = ({ base, top, light, dark, deep }: Paint) => {
    const { width } = MACHINE;
    const { canvas, context } = createCanvas(width + 5, MACHINE_RISE + MACHINE.height + 5);
    fill(context, SHADOW, 5, 60, width, 5);
    fill(context, SHADOW, width, 16, 5, 44);

    plate(context, base, 0, 10, width, 20);
    fill(context, top, 1, 11, width - 2, 1);
    fill(context, light, 1, 11, 1, 18);
    fill(context, deep, 1, 27, width - 2, 1);
    fill(context, dark, width - 2, 11, 1, 17);
    fill(context, INK, 0, 28, width, 1);
    fill(context, base, 1, 29, width - 2, 1);
    fill(context, INK, 1, 30, width - 2, 1);

    // The two posts and the lower part.
    fill(context, INK, 0, 30, 1, 30);
    fill(context, light, 1, 30, 1, 28);
    fill(context, dark, width - 2, 30, 1, 28);
    fill(context, INK, width - 1, 30, 1, 30);
    fill(context, INK, 2, 52, width - 4, 1);
    fill(context, deep, 2, 53, width - 4, 5);
    fill(context, base, 1, 58, width - 2, 1);
    fill(context, INK, 0, 59, width, 1);
    return { canvas, context };
};

const drawLamp = (context: Context, color: string) => {
    plate(context, color, 47, 14, 8, 7);
    fill(context, 'rgb(255 255 255 / 0.3)', 48, 15, 6, 1);
    fill(context, 'rgb(0 0 0 / 0.3)', 48, 19, 6, 1);
};

export const drawPacker = (lamp: string): HTMLCanvasElement => {
    const { canvas, context } = drawBody(YELLOW_PAINT);
    for (let stripe = 0; stripe < 7; stripe++) {
        [6, 5, 5, 4, 3].forEach((x, row) => fill(context, INK, x + stripe * 8, 22 + row, stripe === 6 ? 4 : 5, 1));
    }

    // The hopper, the lamp and the press.
    plate(context, '#777b7b', 15, 0, 29, 17);
    fill(context, '#a2a6a5', 16, 1, 27, 1);
    fill(context, '#5a5e5d', 16, 15, 27, 1);
    for (const x of [20, 27, 34]) fill(context, '#535755', x, 3, 3, 11);
    drawLamp(context, lamp);
    fill(context, '#b9b9b7', 27, 29, 5, 2);
    plate(context, '#6b6b69', 17, 31, 25, 4);
    fill(context, '#dcdcda', 18, 32, 23, 1);
    return canvas;
};

/** Looks at every box from above and tells about it: a screen with a message, a lens and an antenna. */
export const drawNotifier = (lamp: string): HTMLCanvasElement => {
    const { canvas, context } = drawBody(BLUE_PAINT);

    // The antenna. Its tip has the color of the lamp.
    fill(context, INK, 7, 3, 3, 8);
    fill(context, '#a9acae', 8, 3, 1, 8);
    plate(context, lamp, 6, 0, 5, 4);
    plate(context, '#54575a', 4, 9, 9, 3);

    // The screen with a message.
    plate(context, '#242422', 16, 13, 26, 13);
    fill(context, CREAM, 19, 15, 13, 7);
    fill(context, CREAM, 21, 22, 3, 1);
    fill(context, CREAM, 21, 23, 1, 1);
    for (const [y, width] of [[17, 9], [19, 6]] as const) fill(context, '#3b4660', 21, y, width, 1);
    for (const x of [35, 38]) fill(context, '#8292b1', x, 18, 2, 2);
    drawLamp(context, lamp);

    // The lens over the belt.
    plate(context, '#54575a', 23, 29, 13, 5);
    fill(context, '#8b8a82', 24, 30, 11, 1);
    plate(context, '#9fd0e8', 26, 33, 7, 3);
    return canvas;
};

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

/** The steel plate and the orange housing the arm turns on. */
export const drawArmBase = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(28, 24);
    fill(context, SHADOW, 3, 21, 25, 3);
    plate(context, '#54575a', 0, 3, 25, 18);
    fill(context, '#6d7174', 1, 4, 23, 1);
    fill(context, '#3f4144', 1, 18, 23, 2);
    fill(context, '#a9acae', 2, 16, 1, 1);
    fill(context, '#a9acae', 21, 16, 1, 1);
    plate(context, '#bf7324', 4, 0, 17, 13);
    fill(context, '#e8953a', 5, 1, 15, 1);
    fill(context, '#8f5217', 5, 10, 15, 2);
    return canvas;
};

/** The arm is drawn once for each of these positions, from the main belt (0) to the line (the last one). */
export const ARM_POSES = 72;
const POSE = { width: 126, height: 52, pivotX: 70, pivotY: 44 };
/** The joint of the base, from the left edge of the line and its center. */
const PIVOT = { x: ARM_BASE.left + 12, y: -4 };

interface Point {
    x: number;
    y: number;
}
const between = (a: number, b: number, share: number) => Math.round(a + (b - a) * share);

/** The arm turns like a crane seen from the side, so it folds in the middle of the way. */
const poseAt = (share: number): { elbow: Point; hand: Point } => {
    const lift = Math.sin(share * Math.PI);
    return {
        elbow: { x: between(-25, 16, share), y: Math.round(-19 - lift * 7) },
        hand: { x: between(-56, 36, share), y: Math.round(-6 - lift * 14) },
    };
};

/** Middle of the box in the claw, relative to the line, for a position from 0 to 1. */
export const heldBox = (share: number): Point => {
    const { hand } = poseAt(share);
    return { x: PIVOT.x + hand.x, y: PIVOT.y + hand.y + 10 };
};

export const ARM_OFFSET: Point = { x: PIVOT.x - POSE.pivotX, y: PIVOT.y - POSE.pivotY };

const drawBar = (context: Context, from: Point, to: Point, radius: number) => {
    const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), 1);
    const along = (paint: (x: number, y: number) => void) => {
        for (let i = 0; i <= steps; i++) paint(between(from.x, to.x, i / steps), between(from.y, to.y, i / steps));
    };
    along((x, y) => disc(context, INK, x, y, radius + 1));
    along((x, y) => disc(context, '#bf7324', x, y, radius));
    along((x, y) => fill(context, '#f2a03c', x, y - radius + (radius > 1 ? 1 : 0), 1, 1));
};

const drawJoint = (context: Context, { x, y }: Point, radius: number) => {
    disc(context, INK, x, y, radius + 1);
    disc(context, '#54575a', x, y, radius);
    fill(context, '#9a9da0', x - 1, y - 1, 1, 1);
};

export const drawArmPoses = (): HTMLCanvasElement[] =>
    Array.from({ length: ARM_POSES }, (_, index) => {
        const { canvas, context } = createCanvas(POSE.width, POSE.height);
        const at = ({ x, y }: Point): Point => ({ x: x + POSE.pivotX, y: y + POSE.pivotY });
        const pose = poseAt(index / (ARM_POSES - 1));
        const pivot = at({ x: 0, y: 0 });
        const elbow = at(pose.elbow);
        const hand = at(pose.hand);
        drawBar(context, elbow, hand, 1);
        drawBar(context, pivot, elbow, 2);
        drawJoint(context, elbow, 2);
        drawJoint(context, pivot, 3);
        // The claw holds the box from above and a little from the sides.
        fill(context, INK, hand.x - 8, hand.y - 2, 17, 7);
        fill(context, '#b4b7b8', hand.x - 7, hand.y - 1, 15, 1);
        fill(context, '#86898b', hand.x - 7, hand.y, 15, 1);
        context.clearRect(hand.x - 7, hand.y + 3, 15, 2);
        return canvas;
    });
