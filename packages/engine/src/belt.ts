import { BELT_LEAD_SECONDS, SLOT_SECONDS } from './balance';

export const SLOT_MS = SLOT_SECONDS * 1000;
/** Slots are filled and announced this long before their time. */
export const BELT_LEAD_MS = BELT_LEAD_SECONDS * 1000;
const MINUTE_MS = 60_000;

/** Start of the slot that contains `time`. All times are in milliseconds since the epoch. */
export const slotStart = (time: number): number => Math.floor(time / SLOT_MS) * SLOT_MS;

export interface SlotPosition {
    /** Start of the minute. */
    minute: number;
    /** Place within the minute, 0 to 59. */
    slot: number;
}

export const slotPosition = (time: number): SlotPosition => {
    const minute = Math.floor(time / MINUTE_MS) * MINUTE_MS;
    return { minute, slot: Math.floor((time - minute) / SLOT_MS) };
};

/** A stored minute says how far apart its slots are: the belt was slower once. */
export const slotTime = ({ minute, slot }: SlotPosition, slotSeconds: number = SLOT_SECONDS): number =>
    minute + slot * slotSeconds * 1000;
