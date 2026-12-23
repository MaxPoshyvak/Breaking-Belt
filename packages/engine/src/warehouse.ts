import { GOODS_TYPES, type FactoryLine, type FactoryState, type FilterType, type Stack } from '@my-app/types';
import { COMBINER, SAFE_PLACES, TRUCK, WAREHOUSE } from './balance';
import { typesOf } from './filter';
import { travel } from './travel';

export const warehouseSlots = (state: FactoryState): number => WAREHOUSE.slots[state.warehouseLevel - 1] ?? 0;
export const truckSlots = (state: FactoryState): number => TRUCK.slots[state.truckLevel - 1] ?? 0;

/** A single box and a pack both take one slot. */
export const countSlots = (stacks: readonly Stack[]): number => stacks.reduce((sum, { count }) => sum + count, 0);
export const freeSlots = (state: FactoryState): number => warehouseSlots(state) - countSlots(state.stacks);
/** Places that the surplus of a combiner never takes. */
export const keptSlots = (state: FactoryState): number => Math.floor((warehouseSlots(state) * COMBINER.keptPercent) / 100);
export const hasSafePlace = (state: FactoryState): boolean => state.safe.length < SAFE_PLACES;

export const isSameStack = (a: Omit<Stack, 'count'>, b: Omit<Stack, 'count'>): boolean =>
    a.type === b.type && a.scanned === b.scanned && a.packed === b.packed;

/** The one order of stacks, everywhere. */
export const byKind = (a: Stack, b: Stack): number =>
    GOODS_TYPES.indexOf(a.type) - GOODS_TYPES.indexOf(b.type) ||
    Number(a.scanned) - Number(b.scanned) ||
    Number(a.packed) - Number(b.packed);

/** Adds boxes, or takes them away when `count` is below zero. The order of stacks is always the same. */
export const changeStack = (stacks: readonly Stack[], { type, scanned, packed, count }: Stack): Stack[] => {
    const kind = { type, scanned, packed };
    const old = stacks.find((stack) => isSameStack(stack, kind))?.count ?? 0;
    const rest = stacks.filter((stack) => !isSameStack(stack, kind));
    return (old + count > 0 ? [...rest, { ...kind, count: old + count }] : rest).sort(byKind);
};

/** No box can meet more scanners than this on its way: after the first one that works it is scanned. */
const MOST_SCANNERS = 3;

/** Nothing but a caught box starts a scanner again, so until then all of them stay ready. */
export const areScannersReady = ({ machines }: FactoryState, at: number): boolean =>
    machines.every((machine) => machine.kind !== 'scanner' || machine.readyAt <= at);

/**
 * Whether the line has a way for a box of this type, at this moment or a little later. A scanner can be ready or busy
 * when the box comes, and then the box ends up in a different pile, so every case that can still happen is tried.
 */
export const hasWay = (state: FactoryState, { position }: FactoryLine, type: FilterType, at: number): boolean => {
    const most = areScannersReady(state, at) ? 0 : MOST_SCANNERS;
    for (let working = 0; working <= most; working++) {
        let met = 0;
        if (travel(state, position, type, at, () => met++ === working)) return true;
        // It has met no more scanners than that, so the other cases are the same.
        if (met <= working) return false;
    }
    return false;
};

/** A line stops when there is no way for anything it could take. */
export const isLineStopped = (state: FactoryState, line: FactoryLine): boolean =>
    typesOf(line.filter).every((type) => !hasWay(state, line, type, state.settledAt));

/**
 * Why a line does not move. `waiting`: its combiner has enough of this part, and the places that are left in the
 * warehouse are kept for products.
 */
export const lineStop = (state: FactoryState, line: FactoryLine): 'full' | 'waiting' | null => {
    if (!isLineStopped(state, line)) return null;
    return freeSlots(state) > 0 ? 'waiting' : 'full';
};
