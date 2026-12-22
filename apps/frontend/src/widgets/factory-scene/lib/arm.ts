import { createCanvas, disc, fill, INK, plate, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';
import { ARM_BASE } from './layout';

/** An arm looks better with every level: from rust to fresh paint. The way it moves is the same. */
interface ArmPaint {
    base: string;
    light: string;
    dark: string;
    /** The part between the elbow and the claw. */
    fore: readonly [string, string, string];
    /** How many spots of rust there are, from 0 to 1. */
    rust: number;
    hasStripes: boolean;
    joint: string;
}
const ORANGE = ['#bf7324', '#f2a03c', '#834b14'] as const;
const STEEL = ['#a2a8ab', '#d6dadb', '#666c70'] as const;
const PAINTS: readonly ArmPaint[] = [
    { base: '#a5622b', light: '#d08c4b', dark: '#6d3d19', fore: ['#9b5d2c', '#c28247', '#64391a'], rust: 0.34, hasStripes: false, joint: '#54504a' },
    { base: ORANGE[0], light: ORANGE[1], dark: ORANGE[2], fore: ORANGE, rust: 0.1, hasStripes: false, joint: '#54575a' },
    { base: ORANGE[0], light: ORANGE[1], dark: ORANGE[2], fore: ORANGE, rust: 0, hasStripes: true, joint: '#54575a' },
    { base: '#d3852a', light: '#ffbd5c', dark: '#8f5217', fore: STEEL, rust: 0, hasStripes: true, joint: '#54575a' },
    { base: '#e9a52f', light: '#ffe08a', dark: '#9c6518', fore: STEEL, rust: 0, hasStripes: true, joint: '#c49638' },
];
export const paintOf = (level: number): number => Math.min(Math.max(1, level), PAINTS.length) - 1;

/** The steel plate and the housing the arm turns on. */
export const drawArmBase = (level: number): HTMLCanvasElement => {
    const { base, light, dark, hasStripes } = PAINTS[paintOf(level)]!;
    const { canvas, context } = createCanvas(29, 25);
    fill(context, SHADOW, 3, 21, 26, 4);
    plate(context, '#54575a', 0, 3, 25, 18);
    fill(context, '#74797c', 1, 4, 23, 1);
    fill(context, '#74797c', 1, 4, 1, 14);
    fill(context, '#3a3c3f', 1, 18, 23, 2);
    for (const x of [2, 22]) for (const y of [6, 16]) fill(context, '#b9bcbe', x, y, 1, 1);
    plate(context, base, 4, 0, 17, 14);
    fill(context, light, 5, 1, 15, 1);
    fill(context, light, 5, 1, 1, 11);
    fill(context, dark, 5, 11, 15, 2);
    fill(context, dark, 19, 2, 1, 10);
    if (hasStripes) for (let x = 5; x < 19; x += 4) {
        fill(context, INK, x + 1, 11, 2, 1);
        fill(context, INK, x, 12, 2, 1);
    }
    return canvas;
};

/** The arm is drawn once for each of these positions, from the main belt (0) to the line (the last one). */
export const ARM_POSES = 72;
const POSE = { width: 128, height: 56, pivotX: 72, pivotY: 46 };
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

/** Middle of the claw, relative to the line, for a position from 0 to 1. */
export const clawAt = (share: number): Point => {
    const { hand } = poseAt(share);
    return { x: PIVOT.x + hand.x, y: PIVOT.y + hand.y };
};
/** Middle of the box in the claw. */
export const heldBox = (share: number): Point => {
    const { x, y } = clawAt(share);
    return { x, y: y + 10 };
};

export const ARM_OFFSET: Point = { x: PIVOT.x - POSE.pivotX, y: PIVOT.y - POSE.pivotY };

/** A round beam with light on the upper left side and shade on the other one. */
const drawBeam = (
    context: Context,
    from: Point,
    to: Point,
    radius: number,
    [base, light, dark]: readonly [string, string, string],
    { rust = 0, hasStripes = false } = {},
) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const steps = Math.ceil(length * 1.5);
    // Points across the beam, towards the light.
    const turn = dy * 0.6 - dx * 0.8 > 0 ? 1 : -1;
    const across = { x: (-dy / length) * turn, y: (dx / length) * turn };
    const toLight = -across.x * 0.6 - across.y * 0.8 > 0 ? 1 : -1;
    const at = (step: number, side: number): Point => ({
        x: Math.round(from.x + (dx * step) / steps + across.x * side * toLight),
        y: Math.round(from.y + (dy * step) / steps + across.y * side * toLight),
    });
    const along = (paint: (step: number) => void) => {
        for (let step = 0; step <= steps; step++) paint(step);
    };
    const dot = (color: string, { x, y }: Point) => fill(context, color, x, y, 1, 1);
    along((step) => disc(context, INK, at(step, 0).x, at(step, 0).y, radius + 1));
    along((step) => disc(context, dark, at(step, 0).x, at(step, 0).y, radius));
    along((step) => {
        for (let side = 0.4 - radius; side <= radius; side += 0.5) dot(base, at(step, side));
        if (hasStripes && step > steps * 0.3 && step < steps * 0.72 && Math.floor(step / 4) % 2) {
            for (let side = -radius; side <= radius; side += 0.5) dot('#33302c', at(step, side));
        } else dot(light, at(step, radius));
        // Spots stay on the same place of the beam in every pose.
        if (((step * 37) % 100) / 100 < rust) dot('#5a3217', at(step, ((step * 13) % 5) / 2 - 1));
    });
};

const drawJoint = (context: Context, { x, y }: Point, radius: number, color: string) => {
    disc(context, INK, x, y, radius + 1);
    disc(context, color, x, y, radius);
    fill(context, '#c9ccce', x - 1, y - radius + 1, 2, 1);
    fill(context, INK, x, y, 1, 1);
};

export const drawArmPoses = (level: number): HTMLCanvasElement[] => {
    const paint = PAINTS[paintOf(level)]!;
    return Array.from({ length: ARM_POSES }, (_, index) => {
        const { canvas, context } = createCanvas(POSE.width, POSE.height);
        const at = ({ x, y }: Point): Point => ({ x: x + POSE.pivotX, y: y + POSE.pivotY });
        const pose = poseAt(index / (ARM_POSES - 1));
        const pivot = at({ x: 0, y: 0 });
        const elbow = at(pose.elbow);
        const hand = at(pose.hand);
        // The piston that pushes the arm: a thin steel rod from the housing.
        const low = { x: pivot.x + (elbow.x > pivot.x ? -5 : 5), y: pivot.y + 3 };
        const high = { x: between(pivot.x, elbow.x, 0.68), y: between(pivot.y, elbow.y, 0.68) };
        drawBeam(context, low, high, 0, STEEL);
        drawBeam(context, elbow, { x: hand.x, y: hand.y - 2 }, 1, paint.fore, { rust: paint.rust });
        drawBeam(context, pivot, elbow, 2, [paint.base, paint.light, paint.dark], paint);
        drawJoint(context, elbow, 2, paint.joint);
        drawJoint(context, pivot, 3, paint.joint);
        return canvas;
    });
};

/** Middle of the claw inside its picture. */
export const CLAW = { x: 12, y: 3 };

/** It holds the box from above and by its sides. Open, it is wider than any box. */
export const drawClaw = (isOpen: boolean): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(25, 13);
    const half = isOpen ? 11 : 9;
    plate(context, '#6d7377', CLAW.x - 3, 0, 7, 4);
    for (const side of [-1, 1]) {
        const x = CLAW.x + side * half;
        fill(context, INK, x - 1, 4, 3, isOpen ? 6 : 7);
        fill(context, side < 0 ? '#c6cacc' : '#80868a', x, 4, 1, isOpen ? 5 : 6);
        // The finger bends towards the box.
        if (isOpen) continue;
        fill(context, INK, x - side, 9, 2, 2);
    }
    plate(context, '#969ca0', CLAW.x - half, 2, half * 2 + 1, 4);
    fill(context, '#cfd3d5', CLAW.x - half + 1, 3, half * 2 - 1, 1);
    return canvas;
};
