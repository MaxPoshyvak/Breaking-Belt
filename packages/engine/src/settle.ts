import type { EventType, FactoryLine, FactoryState } from '@my-app/types';
import { ARM, HISTORY_DAYS, LINE_GAP_SLOTS, LINES, PACKER } from './balance';
import { SLOT_MS, slotStart } from './belt';
import { filterLets, isRare, type KeywordMatches } from './filter';
import { changeStack, freeSlots, hasPacker, hasRoom, hasSafePlace } from './warehouse';

const DAY_MS = 86_400_000;

export interface SettleBox {
    type: EventType;
    eventId: number;
}

/** Boxes on the belt by the time of their slot. */
export type SettleBoxes = ReadonlyMap<number, SettleBox>;

export interface Catch extends SettleBox {
    slotAt: number;
    /** When the arm took the box. */
    at: number;
    line: number;
    /** `pack`: this box completed a pack. `buffer`: it waits for the packer. */
    to: 'warehouse' | 'safe' | 'buffer' | 'pack';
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

/**
 * Calculates the factory up to `now` from what was on the belt. Pure: the server and the browser get the same answer,
 * and settling in one go or in many small steps gives the same state.
 */
export const settle = (start: FactoryState, boxes: SettleBoxes, matches: KeywordMatches, now: number): Settled => {
    if (now <= start.settledAt) return { state: start, catches: [] };
    const state: FactoryState = { ...start, settledAt: now };
    const catches: Catch[] = [];
    const lowestFirst = start.lines.map(({ position }) => position).sort((a, b) => b - a);
    let taken = new Set(start.takenSlots);

    for (let at = slotStart(settleStart(start, now)) + SLOT_MS; at <= now; at += SLOT_MS) {
        for (const position of lowestFirst) {
            const slotAt = at - lineDelayMs(position);
            const box = boxes.get(slotAt);
            if (!box || taken.has(slotAt)) continue;
            const to = offer(state, position, box, matches, at);
            if (!to) continue;
            taken.add(slotAt);
            catches.push({ ...box, slotAt, at, line: position, to });
        }
    }

    // A box above the first line is gone, nobody can ask for it any more.
    taken = new Set([...taken].filter((slotAt) => slotAt + LONGEST_DELAY_MS > now));
    state.takenSlots = [...taken].sort((a, b) => a - b);
    return { state, catches };
};

/** Gives one box to one line. Changes `state` (a copy that belongs to `settle`) when the line takes it. */
const offer = (
    state: FactoryState,
    position: number,
    { type, eventId }: SettleBox,
    matches: KeywordMatches,
    at: number,
): Catch['to'] | null => {
    const line = state.lines.find((one) => one.position === position)!;
    if (!filterLets(line, type, eventId, matches)) return null;

    if (isRare(type)) {
        if (hasSafePlace(state)) {
            state.safe = [...state.safe, { eventId, type, caughtAt: at }];
            return 'safe';
        }
        if (freeSlots(state) <= 0) return null;
        state.stacks = changeStack(state.stacks, { type, packed: false, count: 1 });
        return 'warehouse';
    }

    if (line.armReadyAt > at || !hasRoom(state, line, type)) return null;
    // Counting from one slot back keeps the average rate exact on the 2-second grid.
    const armReadyAt = Math.max(line.armReadyAt, at - SLOT_MS) + armCooldownMs(line.armLevel);

    if (!hasPacker(state, position)) {
        state.stacks = changeStack(state.stacks, { type, packed: false, count: 1 });
        changeLine(state, { ...line, armReadyAt });
        return 'warehouse';
    }
    const waiting = (line.packBuffer[type] ?? 0) + 1;
    const others = { ...line.packBuffer };
    delete others[type];
    if (waiting < PACKER.boxes) {
        changeLine(state, { ...line, armReadyAt, packBuffer: { ...others, [type]: waiting } });
        return 'buffer';
    }
    state.stacks = changeStack(state.stacks, { type, packed: true, count: 1 });
    changeLine(state, { ...line, armReadyAt, packBuffer: others });
    return 'pack';
};

const changeLine = (state: FactoryState, line: FactoryLine) => {
    state.lines = state.lines.map((one) => (one.position === line.position ? line : one));
};
