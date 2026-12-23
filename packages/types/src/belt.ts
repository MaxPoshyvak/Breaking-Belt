import { z } from 'zod';
import { eventTypeSchema } from './event';

/** Redis channel the worker publishes belt slots to and the backend listens on. */
export const BELT_CHANNEL = 'belt';

/** One stored box: `[slot, type, eventId]`. The slot is counted from the start of its minute. */
export const beltMinuteBoxSchema = z.tuple([z.number().int().min(0), eventTypeSchema, z.number().int().positive()]);
export type BeltMinuteBox = z.infer<typeof beltMinuteBoxSchema>;
export const beltMinuteBoxesSchema = z.array(beltMinuteBoxSchema);

export const beltBoxSchema = z.object({
    eventId: z.number().int().positive(),
    type: eventTypeSchema,
    title: z.string(),
});
export type BeltBox = z.infer<typeof beltBoxSchema>;

/**
 * One place on the belt. It is announced before its time comes: `slotAt` is when the box reaches the lowest arm.
 * An empty place is sent too, so a browser can tell "empty" from "missed".
 */
export const beltSlotSchema = z.object({
    slotAt: z.number().int(),
    box: beltBoxSchema.nullable(),
});
export type BeltSlot = z.infer<typeof beltSlotSchema>;

export const recentBeltQuerySchema = z.object({
    /** Boxes from this moment on, but no older than what a guest can keep. Without it, the last 2 minutes. */
    since: z.coerce.number().int().positive().optional(),
});

/** `GET /belt/recent`. `now` is the server clock, so browsers with a wrong clock stay in step. */
export const recentBeltSchema = z.object({
    now: z.number().int(),
    slots: z.array(beltSlotSchema),
});
export type RecentBelt = z.infer<typeof recentBeltSchema>;
