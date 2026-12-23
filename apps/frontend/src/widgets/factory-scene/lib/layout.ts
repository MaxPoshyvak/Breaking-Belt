import { LINE_GAP_SLOTS, lineDelayMs, LONGEST_DELAY_MS, SLOT_MS } from '@my-app/engine';
import { LINE_GAP, MACHINE } from '@/shared/lib/pixi/machine-size';
import type { Viewport } from '@/shared/lib/pixi/viewport';

/** Where things stand, in art pixels. Measured from docs/design.pdf. */
export const BELT = { center: 84, left: 73, width: 23, top: 103 };
export const FURNACE = { left: 48, top: 54, width: 73, bottom: 103 };
/** Ends under the bar at the top of the window, so its smoke is seen. */
export const CHIMNEY = { x: 98, y: 33, width: 15, bottom: 50 };
export const MOUTH = { left: 65, top: 68, width: 39 };

/** Distance between two neighbouring places on the belt. A box rides from one arm to the next in a whole number of them. */
export const SLOT_GAP = LINE_GAP / LINE_GAP_SLOTS;
const SPEED = SLOT_GAP / SLOT_MS;
/** Here the flames hide the box completely. */
export const BURN_Y = 91;

const FIRST_LINE_Y = 150;
/** Center of the belt of a line. */
export const lineY = (position: number): number => FIRST_LINE_Y + (position - 1) * LINE_GAP;

/** Center of a box on the main belt. The belt moves up, and at `slotAt + lineDelayMs` the box is at the arm. */
export const slotY = (slotAt: number, now: number): number =>
    Math.round(lineY(1) + (slotAt + LONGEST_DELAY_MS - now) * SPEED);

/** Parts of a line. Heights are counted from its center. */
export const STRIP = { left: 128, top: -34, height: 60 };
export const LINE_BELT = { left: 162, top: -11 };
export const ARM_BASE = { left: 128, top: -9 };
/** The arm puts boxes down here. */
export const DROP_X = 176;
const FIRST_MACHINE_X = 241;
const MACHINE_GAP = 108;
/** The signs of a line stand one under another at its arm. */
export const SIGN = { left: 132, top: 19 };

/** What depends on the screen. All the rest stands in the same place everywhere. */
export interface FactoryLayout {
    /** This much of the yard is hidden to the left of the screen. */
    left: number;
    /** The yard starts this much lower, because the bar at the top is taller than usual. */
    top: number;
    /** Room under the last line for the bar and the notices at the bottom. */
    bottom: number;
    /** Left edge of a machine. */
    machineX: (slot: number) => number;
    /** The signs end before the first machine, so they never cover it. */
    signWidth: number;
    /** The name of a line may go on under the first machine, if nothing stands there on both lines. */
    longSignWidth: number;
    cat: { x: number; y: number };
}

/** The furnace stands right at the edge of a phone. */
const PHONE_LEFT = 44;
const PHONE_CAT = { x: 172, y: 86 };
const NARROW_FIRST_MACHINE_X = 219;
/** In CSS pixels, like the bars themselves. */
const PHONE_BARS = { top: 48, bottom: { portrait: 124, landscape: 64 } };
/** The bar at the top covers this much of the yard on a big screen. */
const BAR = 24;

export const factoryLayout = ({ width, unit, phone }: Viewport): FactoryLayout => {
    const isUpright = phone === 'portrait';
    const left = isUpright ? PHONE_LEFT : 0;
    // All three machines fit the width of a phone. They move apart as soon as there is room.
    const spare = Math.max(0, width - 360);
    const first = isUpright ? Math.min(FIRST_MACHINE_X, NARROW_FIRST_MACHINE_X + Math.floor(spare / 3)) : FIRST_MACHINE_X;
    const gap = isUpright ? Math.min(MACHINE_GAP, Math.floor((left + width - 2 - MACHINE.width - first) / 2)) : MACHINE_GAP;
    return {
        left,
        top: phone ? Math.max(0, Math.ceil(PHONE_BARS.top / unit) - BAR) : 0,
        bottom: phone ? Math.ceil(PHONE_BARS.bottom[phone] / unit) : 0,
        machineX: (slot) => first + (slot - 1) * gap,
        signWidth: first - SIGN.left - 3,
        longSignWidth: first + (isUpright ? gap : 0) - SIGN.left - 3,
        cat: isUpright ? PHONE_CAT : { x: 12, y: 84 },
    };
};

/** Top of the sign that sells the next line. */
export const newLineY = (lines: number): number => lineY(lines + 1) - 26;

/** Room for `rows` lines, so the last one is not cut off. */
export const worldHeight = (rows: number, viewportHeight: number, { top, bottom }: Pick<FactoryLayout, 'top' | 'bottom'>): number =>
    Math.max(viewportHeight, top + lineY(rows) + 50 + bottom);

export { LINE_GAP, lineDelayMs, MACHINE };
