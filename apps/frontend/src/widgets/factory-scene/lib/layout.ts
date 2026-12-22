import { LINE_GAP_SLOTS, lineDelayMs, LONGEST_DELAY_MS, SLOT_MS } from '@my-app/engine';
import { LINE_GAP, MACHINE } from '@/shared/lib/pixi/machine-size';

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
export const CAT = { x: 12, y: 84 };
const FIRST_MACHINE_X = 241;
const MACHINE_GAP = 108;
export const machineX = (slot: number): number => FIRST_MACHINE_X + (slot - 1) * MACHINE_GAP;
/** The signs of a line stand one under another at its arm. They end before the first machine, so they never cover it. */
const SIGN_LEFT = 132;
export const SIGN = { left: SIGN_LEFT, top: 19, maxWidth: FIRST_MACHINE_X - SIGN_LEFT - 3 };

/** Top of the sign that sells the next line. */
export const newLineY = (lines: number): number => lineY(lines + 1) - 26;

/** Room for `rows` lines, so the last one is not cut off. */
export const worldHeight = (rows: number, viewportHeight: number): number =>
    Math.max(viewportHeight, lineY(rows) + 50);

export { LINE_GAP, lineDelayMs, MACHINE };
