import type { Goods, Step } from '@my-app/engine';
import { packKeyOf } from '@my-app/engine';
import type { PackBuffer } from '@my-app/types';

/** How the machines move the boxes. All times in milliseconds. */
const PULL_MS = 380;
const DOWN_MS = 420;
/** The press goes back up while the pack stands still. */
const HOLD_MS = 240;
export const PACK_MS = PULL_MS + DOWN_MS + HOLD_MS;
/** The parts become one thing inside the combiner. */
const MIX_MS = 320;
const COMBINE_MS = PULL_MS + MIX_MS + DOWN_MS;
/** The box stops under the light, and in the middle of it gets its barcode. */
export const SCAN_MS = 640;
/** This high a box is hidden behind the body of a machine. */
const HIDDEN = 21;
/** How far the press goes down to touch a pack on the belt. */
const PRESS_WAY = 15;

export interface Work {
    /** Height of the box above the belt. Null while it is inside the machine. */
    lift: number | null;
    /** It is already what leaves the machine. */
    isChanged: boolean;
    isDone: boolean;
}

const pull = (ms: number) => Math.round((ms / PULL_MS) ** 2 * HIDDEN);
const lower = (ms: number) => Math.round((1 - Math.min(1, ms / DOWN_MS) ** 2) * HIDDEN);

/** How high a product is while it comes down out of a combiner, `ms` after it was made. */
export const emergeLift = (ms: number): number => lower(ms);

/** What a machine has done with a box after `ms`. A box in a tray or a buffer stays inside for good. */
export const workAt = (did: Step['did'], ms: number): Work => {
    if (did === 'scan') return { lift: 0, isChanged: ms >= SCAN_MS / 2, isDone: ms >= SCAN_MS };
    if (ms < PULL_MS) return { lift: pull(ms), isChanged: false, isDone: false };
    if (did === 'tray' || did === 'buffer') return { lift: null, isChanged: false, isDone: false };
    const inside = did === 'combine' ? PULL_MS + MIX_MS : PULL_MS;
    if (ms < inside) return { lift: null, isChanged: false, isDone: false };
    return { lift: lower(ms - inside), isChanged: true, isDone: ms >= (did === 'combine' ? COMBINE_MS : PACK_MS) };
};

/** The pack has just been pressed. */
export const isPressed = (ms: number): boolean => ms >= PULL_MS + DOWN_MS;

/** How far the press has come down. It follows the pack. */
export const pressDepth = (ms: number): number => {
    const { lift, isChanged } = workAt('pack', ms);
    if (!isChanged || lift === null) return 0;
    if (!isPressed(ms)) return Math.max(0, PRESS_WAY - lift);
    const up = (ms - PULL_MS - DOWN_MS) / HOLD_MS;
    return Math.max(0, (1 - up) * PRESS_WAY);
};

/** Something the factory has already counted, but the player has not seen yet. */
export interface Pending {
    did: Step['did'];
    /** What comes into the machine. */
    goods: Goods;
}

/**
 * The factory counts a box when the arm takes it, but the player sees it go into the packer later. This goes back in
 * time: how many boxes of the fullest kind are inside, without those that are still on their way, oldest first.
 */
export const seenInPacker = (waiting: PackBuffer, onTheWay: readonly Pending[], size: number): number => {
    const seen = { ...waiting };
    for (const { did, goods } of onTheWay.toReversed()) {
        const key = packKeyOf(goods);
        seen[key] = did === 'pack' ? size - 1 : Math.max(0, (seen[key] ?? 0) - 1);
    }
    return Math.max(0, ...Object.values(seen));
};

export interface Tray {
    type: Goods['type'];
    /** How many the recipe takes for one product. */
    need: number;
    has: number;
}

/** The same for the two trays of a combiner. */
export const seenInTrays = (trays: readonly Tray[], onTheWay: readonly Pending[]): number[] => {
    const seen = trays.map(({ has }) => has);
    for (const { did, goods } of onTheWay.toReversed()) {
        trays.forEach(({ type, need }, index) => {
            seen[index]! += (did === 'combine' ? need : 0) - (type === goods.type ? 1 : 0);
        });
    }
    return seen.map((count) => Math.max(0, count));
};
