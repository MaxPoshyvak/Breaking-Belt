import { SLOT_MS } from '@my-app/engine';

/** Where things stand, in art pixels. Measured from docs/design.pdf. */
export const BELT = { center: 84, left: 73, width: 23, top: 103 };
export const FURNACE = { left: 48, top: 48, width: 73, bottom: 103 };
export const MOUTH = { left: 65, top: 68, width: 39 };

/** Distance between two neighbouring places on the belt. */
export const SLOT_GAP = 28;
const SPEED = SLOT_GAP / SLOT_MS;

/** A box starts just below the window, so it never pops up in view. */
const ENTRY_MARGIN = 12;
/** Here the flames hide the box completely. */
export const BURN_Y = 91;

/** Center of a place on the belt at the given belt time. The belt moves up. */
export const slotY = (slotAt: number, now: number, sceneHeight: number): number =>
    sceneHeight + ENTRY_MARGIN + Math.round((slotAt - now) * SPEED);
