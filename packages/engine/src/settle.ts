import { EVENT_TYPES, type EventType, type FactoryState, type FilterType } from '@my-app/types';
import { ARM, HISTORY_DAYS, LINE_GAP_SLOTS, LINES, RARE_TYPES } from './balance';
import { SLOT_MS, slotStart } from './belt';
import { filterLets, isRare, keywordsOf, typesOf, type KeywordMatches } from './filter';
import { updateOrders } from './orders';
import { travel, type Goods, type Step } from './travel';
import { areScannersReady, changeStack, freeSlots, hasSafePlace, hasWay, isLineStopped, keptSlots } from './warehouse';

const DAY_MS = 86_400_000;

export interface SettleBox {
    type: EventType;
    eventId: number;
}

/** Boxes on the belt by the time of their slot. An ordinary `Map` is good, `BeltPart` is faster for a long time. */
export interface SettleBoxes extends Iterable<[number, SettleBox]> {
    get: (slotAt: number) => SettleBox | undefined;
}

/** The same as a `Map`, but a day of boxes takes no more memory than two short lists of numbers. */
export class BeltPart implements SettleBoxes {
    private readonly types: Uint8Array;
    private readonly eventIds: Int32Array;

    /** Holds the slots from `from` up to and including `until`. */
    constructor(
        private readonly from: number,
        until: number,
    ) {
        const slots = Math.max(0, Math.floor((until - from) / SLOT_MS) + 1);
        this.types = new Uint8Array(slots);
        this.eventIds = new Int32Array(slots);
    }

    /** A box outside of the part is left out. */
    set(slotAt: number, type: EventType, eventId: number) {
        const place = (slotAt - this.from) / SLOT_MS;
        this.types[place] = EVENT_TYPES.indexOf(type) + 1;
        this.eventIds[place] = eventId;
    }

    get(slotAt: number): SettleBox | undefined {
        const place = (slotAt - this.from) / SLOT_MS;
        const type = EVENT_TYPES[(this.types[place] ?? 0) - 1];
        return type && { type, eventId: this.eventIds[place]! };
    }

    /** Leaves out the boxes that nobody needs. */
    keep(isNeeded: (type: EventType, eventId: number) => boolean) {
        for (let place = 0; place < this.types.length; place++) {
            const type = EVENT_TYPES[this.types[place]! - 1];
            if (type && !isNeeded(type, this.eventIds[place]!)) this.types[place] = 0;
        }
    }

    *[Symbol.iterator](): Generator<[number, SettleBox]> {
        for (let place = 0; place < this.types.length; place++) {
            const slotAt = this.from + place * SLOT_MS;
            const box = this.get(slotAt);
            if (box) yield [slotAt, box];
        }
    }
}

export interface Catch extends SettleBox {
    slotAt: number;
    /** When the arm took the box. */
    at: number;
    line: number;
    /** `machine`: it waits in a machine for others. */
    to: 'warehouse' | 'safe' | 'machine';
    /** What the machines did with it, from left to right. */
    steps: readonly Step[];
    /** What has come to the warehouse because of this box: itself, a product or a pack. */
    stored: Goods | null;
}

export interface Settled {
    state: FactoryState;
    catches: Catch[];
}

export const MAX_LINES = LINES.costs.length + 1;

/** `slotAt` is the moment a box passes the lowest possible line. It reaches the lines above later. */
export const lineDelayMs = (position: number): number => (MAX_LINES - position) * LINE_GAP_SLOTS * SLOT_MS;
export const LONGEST_DELAY_MS = lineDelayMs(1);

export const armPerMinute = (level: number): number => ARM.perMinute[level - 1] ?? ARM.perMinute[0];
export const armCooldownMs = (level: number): number => Math.round(60_000 / armPerMinute(level));

/** The first belt slot that `settle` can still need. */
export const firstNeededSlot = (state: FactoryState, now: number): number =>
    slotStart(settleStart(state, now)) - LONGEST_DELAY_MS;

const settleStart = (state: FactoryState, now: number) => Math.max(state.settledAt, now - HISTORY_DAYS * DAY_MS);

/** True when no line can take an ordinary box any more. Only a sale or a change by the player can start them again. */
export const areLinesStopped = (state: FactoryState): boolean =>
    canRefuse(state) && state.lines.every((line) => isLineStopped(state, line));

/** While there is enough room, nothing can say no. This is asked after every box, and it is much cheaper than to try. */
const canRefuse = (state: FactoryState): boolean => {
    const kept = state.machines.some(({ kind }) => kind === 'combiner') ? keptSlots(state) : 0;
    return freeSlots(state) <= kept;
};

const bitOf = (type: EventType): number => 1 << EVENT_TYPES.indexOf(type);

/** A line while its boxes are counted. */
interface Taker {
    position: number;
    /** Its place in `state.lines`. */
    index: number;
    delay: number;
    /** Lines with a combiner between them have the same group: a box on one of them can change what the others can take. */
    group: number;
    /** Ordinary types that its filter lets through. */
    types: readonly FilterType[];
    /** Boxes with its keywords. Null when it has no keywords. */
    matches: ReadonlySet<number> | null;
    /** What is worth trying, as bits: everything that it may take, without the types that have no way now. */
    chances: number;
    allChances: number;
    /** Types that surely have a way now. */
    ways: number;
}

const NOTHING: ReadonlySet<number> = new Set();

/**
 * Calculates only what the arms take from the belt, without the orders. A long absence asks millions of times whether a
 * line takes a box, and nearly always the answer is no. So the answers are remembered until something changes.
 */
export const settleBelt = (start: FactoryState, boxes: SettleBoxes, matches: KeywordMatches, now: number): Settled => {
    if (now <= start.settledAt) return { state: start, catches: [] };
    const state: FactoryState = { ...start, settledAt: now };
    const catches: Catch[] = [];
    const rareChances = RARE_TYPES.reduce((bits, type) => bits | bitOf(type), 0);
    let group = 0;
    const takers = start.lines.map(({ position, filter }, index): Taker => {
        const types = typesOf(filter);
        const allChances = types.reduce((bits, type) => bits | bitOf(type), rareChances);
        return {
            position,
            index,
            delay: lineDelayMs(position),
            group: start.machines.some(({ kind, line }) => kind === 'combiner' && line === position - 1) ? group : ++group,
            types,
            matches: keywordsOf(filter).length > 0 ? (matches.get(position) ?? NOTHING) : null,
            chances: allChances,
            allChances,
            ways: 0,
        };
    });
    const lowestFirst = takers.sort((a, b) => b.position - a.position);
    const taken = new Set(start.takenSlots);
    let mayRefuse = canRefuse(state);

    /** Whether a box of this type could go anywhere from this line. */
    const isOpen = (taker: Taker, type: FilterType, at: number): boolean => {
        const bit = bitOf(type);
        if (!mayRefuse || taker.ways & bit) return true;
        if (!(taker.chances & bit)) return false;
        if (hasWay(state, state.lines[taker.index]!, type, at)) taker.ways |= bit;
        else taker.chances &= ~bit;
        return (taker.ways & bit) !== 0;
    };
    const areAllStopped = (at: number) => mayRefuse && takers.every((taker) => !taker.types.some((type) => isOpen(taker, type, at)));
    /** After a caught box. If it took a place in the warehouse, the other lines may have lost a way too, but none has got a new one. */
    const forget = (changed: Taker, isStored: boolean) => {
        for (const taker of takers) {
            if (taker.group === changed.group) taker.chances = taker.allChances;
            if (taker.group === changed.group || isStored) taker.ways = 0;
        }
    };
    let isStopped = areAllStopped(start.settledAt);

    const pass = (taker: Taker, slotAt: number, box: SettleBox, at: number) => {
        if (taken.has(slotAt)) return;
        const { type, eventId } = box;
        if (!isRare(type)) {
            if (state.lines[taker.index]!.armReadyAt > at || (taker.matches && !taker.matches.has(eventId))) return;
            if (!isOpen(taker, type as FilterType, at)) return;
        }
        const result = offer(state, taker.position, box, matches, at);
        if (result) {
            taken.add(slotAt);
            catches.push({ ...box, slotAt, at, line: taker.position, ...result });
            mayRefuse = canRefuse(state);
            forget(taker, result.stored !== null);
            isStopped = areAllStopped(at);
        } else if (!isRare(type) && areScannersReady(state, at)) {
            // Only a scanner that gets ready could still change this answer, and all of them are ready.
            taker.chances &= ~bitOf(type);
            taker.ways &= ~bitOf(type);
            isStopped = areAllStopped(at);
        }
    };

    let at = slotStart(settleStart(start, now)) + SLOT_MS;
    // Every box is looked up once and not once for every line.
    const row: (SettleBox | undefined)[] = [];
    const bits: number[] = [];
    const look = (slotAt: number) => {
        const box = boxes.get(slotAt);
        row.push(box);
        bits.push(box ? bitOf(box.type) : 0);
    };
    const first = at - LONGEST_DELAY_MS;
    for (let slotAt = first; slotAt < at; slotAt += SLOT_MS) look(slotAt);
    for (; at <= now && !isStopped; at += SLOT_MS) {
        look(at);
        for (const taker of lowestFirst) {
            const place = (at - taker.delay - first) / SLOT_MS;
            if (bits[place]! & taker.chances) pass(taker, at - taker.delay, row[place]!, at);
        }
    }

    // The rest of a long absence: ordinary boxes burn, so only the rare ones are worth a look.
    if (at <= now) {
        const rares: [number, SettleBox][] = [];
        for (const one of boxes) if (isRare(one[1].type)) rares.push(one);
        rares
            .flatMap(([slotAt, box]) => lowestFirst.map((taker) => ({ taker, slotAt, box, at: slotAt + taker.delay })))
            .filter((one) => one.at >= at && one.at <= now)
            .sort((a, b) => a.at - b.at || b.taker.position - a.taker.position)
            .forEach((one) => pass(one.taker, one.slotAt, one.box, one.at));
    }

    // A box above the first line is gone, nobody can ask for it any more.
    state.takenSlots = [...taken].filter((slotAt) => slotAt + LONGEST_DELAY_MS > now).sort((a, b) => a - b);
    return { state, catches };
};

/**
 * Calculates the factory up to `now` from what was on the belt. Pure: the server and the browser get the same answer,
 * and settling in one go or in many small steps gives the same state.
 */
export const settle = (start: FactoryState, boxes: SettleBoxes, matches: KeywordMatches, now: number): Settled => {
    if (now <= start.settledAt) return { state: start, catches: [] };
    const { state, catches } = settleBelt(start, boxes, matches, now);
    return { state: { ...state, orders: updateOrders(start, now) }, catches };
};

/** Gives one box to one line. Changes `state` (a copy that belongs to `settle`) when the line takes it. */
const offer = (
    state: FactoryState,
    position: number,
    { type, eventId }: SettleBox,
    matches: KeywordMatches,
    at: number,
): Pick<Catch, 'to' | 'steps' | 'stored'> | null => {
    const line = state.lines.find((one) => one.position === position)!;
    const isRareBox = isRare(type);
    if (!isRareBox && line.armReadyAt > at) return null;
    if (!filterLets(line, type, eventId, matches)) return null;

    if (isRareBox) {
        if (hasSafePlace(state)) {
            state.safe = [...state.safe, { eventId, type, caughtAt: at }];
            return { to: 'safe', steps: [], stored: { type, scanned: false, packed: false } };
        }
        if (freeSlots(state) <= 0) return null;
        const stored = { type, scanned: false, packed: false };
        state.stacks = changeStack(state.stacks, { ...stored, count: 1 });
        return { to: 'warehouse', steps: [], stored };
    }

    const trip = travel(state, position, type, at);
    if (!trip) return null;
    const { machines, lines } = trip.apply();
    // Counting from one slot back keeps the average rate exact on the 2-second grid.
    const armReadyAt = Math.max(line.armReadyAt, at - SLOT_MS) + armCooldownMs(line.armLevel);
    state.machines = machines;
    state.lines = lines.map((one) => (one.position === position ? { ...one, armReadyAt } : one));
    if (trip.stored) state.stacks = changeStack(state.stacks, { ...trip.stored, count: 1 });
    return { to: trip.stored ? 'warehouse' : 'machine', steps: trip.steps, stored: trip.stored };
};
