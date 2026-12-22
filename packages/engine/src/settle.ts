import type { EventType, FactoryLine, FactoryState } from '@my-app/types';
import { ARM, HISTORY_DAYS, LINE_GAP_SLOTS, LINES, PACKER } from './balance';
import { SLOT_MS, slotStart } from './belt';
import { filterLets, isRare, type KeywordMatches } from './filter';
import { changeStack, freeSlots, hasPacker, hasRoom, hasSafePlace, isLineStopped } from './warehouse';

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

/** True when no line can take an ordinary box any more. Only a sale or a change by the player can start them again. */
export const areLinesStopped = (state: FactoryState): boolean => state.lines.every((line) => isLineStopped(state, line));

/**
 * Calculates the factory up to `now` from what was on the belt. Pure: the server and the browser get the same answer,
 * and settling in one go or in many small steps gives the same state.
 */
export const settle = (start: FactoryState, boxes: SettleBoxes, matches: KeywordMatches, now: number): Settled => {
    if (now <= start.settledAt) return { state: start, catches: [] };
    const state: FactoryState = { ...start, settledAt: now };
    const catches: Catch[] = [];
    const lowestFirst = start.lines
        .map(({ position }) => ({ position, delay: lineDelayMs(position) }))
        .sort((a, b) => b.position - a.position);
    const taken = new Set(start.takenSlots);
    let isStopped = areLinesStopped(state);

    const pass = (position: number, slotAt: number, box: SettleBox, at: number) => {
        if (taken.has(slotAt)) return;
        const to = offer(state, position, box, matches, at);
        if (!to) return;
        taken.add(slotAt);
        catches.push({ ...box, slotAt, at, line: position, to });
        isStopped = areLinesStopped(state);
    };

    let at = slotStart(settleStart(start, now)) + SLOT_MS;
    for (; at <= now && !isStopped; at += SLOT_MS) {
        for (const { position, delay } of lowestFirst) {
            const box = boxes.get(at - delay);
            if (box) pass(position, at - delay, box, at);
        }
    }

    // The rest of a long absence: ordinary boxes burn, so only the rare ones are worth a look.
    if (at <= now) {
        const rares = [...boxes].filter(([, { type }]) => isRare(type));
        rares
            .flatMap(([slotAt, box]) => lowestFirst.map(({ position, delay }) => ({ position, slotAt, box, at: slotAt + delay })))
            .filter((one) => one.at >= at && one.at <= now)
            .sort((a, b) => a.at - b.at || b.position - a.position)
            .forEach((one) => pass(one.position, one.slotAt, one.box, one.at));
    }

    // A box above the first line is gone, nobody can ask for it any more.
    state.takenSlots = [...taken].filter((slotAt) => slotAt + LONGEST_DELAY_MS > now).sort((a, b) => a - b);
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
    const isRareBox = isRare(type);
    // The cheapest question first: a long absence asks it a million times.
    if (!isRareBox && line.armReadyAt > at) return null;
    if (!filterLets(line, type, eventId, matches)) return null;

    if (isRareBox) {
        if (hasSafePlace(state)) {
            state.safe = [...state.safe, { eventId, type, caughtAt: at }];
            return 'safe';
        }
        if (freeSlots(state) <= 0) return null;
        state.stacks = changeStack(state.stacks, { type, packed: false, count: 1 });
        return 'warehouse';
    }

    if (!hasRoom(state, line, type)) return null;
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
