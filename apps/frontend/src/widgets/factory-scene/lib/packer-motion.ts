import type { Catch } from '@my-app/engine';

/** The packer pulls a box in, and after the last one it puts a pack down and presses it. All times in milliseconds. */
const PULL_MS = 380;
const DOWN_MS = 420;
/** The press goes back up while the pack stands still. */
const HOLD_MS = 240;
export const PACK_MS = PULL_MS + DOWN_MS + HOLD_MS;
/** This high a box is hidden behind the body of the packer. */
const HIDDEN = 21;
/** How far the press goes down to touch a pack on the belt. */
const PRESS_WAY = 15;

interface PackerStep {
    /** Height of the box above the belt. */
    lift: number;
    isPack: boolean;
    isPressed: boolean;
}

/** Where the box is after `ms` of work. Null while it is inside, or for good when it only waits for others. */
export const boxInPacker = (ms: number, isLast: boolean): PackerStep | null => {
    if (ms < PULL_MS) return { lift: Math.round((ms / PULL_MS) ** 2 * HIDDEN), isPack: false, isPressed: false };
    if (!isLast) return null;
    const down = Math.min(1, (ms - PULL_MS) / DOWN_MS);
    return { lift: Math.round((1 - down * down) * HIDDEN), isPack: true, isPressed: down === 1 };
};

/** How far the press has come down. It follows the pack. */
export const pressDepth = (ms: number): number => {
    const step = boxInPacker(ms, true);
    if (!step?.isPack) return 0;
    if (!step.isPressed) return Math.max(0, PRESS_WAY - step.lift);
    const up = (ms - PULL_MS - DOWN_MS) / HOLD_MS;
    return Math.max(0, (1 - up) * PRESS_WAY);
};

type Waiting = Partial<Record<Catch['type'], number>>;

/**
 * The factory counts a box when the arm takes it, but the player sees it go into the packer later. This goes back in
 * time: how many boxes of the fullest kind are inside, without those that are still `onTheWay`, oldest first.
 */
export const seenInPacker = (waiting: Waiting, onTheWay: readonly Catch[], size: number): number => {
    const seen = { ...waiting };
    for (const { type, to } of onTheWay.toReversed()) {
        seen[type] = to === 'pack' ? size - 1 : Math.max(0, (seen[type] ?? 0) - 1);
    }
    return Math.max(0, ...Object.values(seen));
};
