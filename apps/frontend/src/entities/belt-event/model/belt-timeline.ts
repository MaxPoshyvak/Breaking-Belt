import type { BeltBox, BeltSlot, RecentBelt } from '@my-app/types';

export interface TimelineBox extends BeltBox {
    slotAt: number;
}

/** Boxes are shown this much later than they appear, so a slow message still comes in time. */
const DELAY_MS = 1000;
/** The server knows the last 2 minutes, there is no use in remembering more. */
const KEEP_MS = 2 * 60_000;

/**
 * What is on the belt and what time it is there. Everybody who has the same slots and the same belt time
 * sees the same picture. Not React state: the scene reads it in every frame.
 */
export class BeltTimeline {
    private boxes: TimelineBox[] = [];
    /** How far this computer's clock is ahead of the belt. Null until the first message. */
    private skew: number | null = null;

    /** Belt time to draw, or null while nothing is known. */
    now(clock: number): number | null {
        return this.skew === null ? null : clock - this.skew - DELAY_MS;
    }

    /** Oldest first. */
    list(): readonly TimelineBox[] {
        return this.boxes;
    }

    /** After a (re)connect: fills the gap and sets the clock again. */
    addRecent({ now, slots }: RecentBelt, clock: number) {
        this.skew = clock - now;
        this.merge(slots, now);
    }

    addSlot(slot: BeltSlot, clock: number) {
        // The message that was the fastest shows the clock difference best.
        const skew = clock - slot.slotAt;
        if (this.skew === null || skew < this.skew) this.skew = skew;
        this.merge([slot], slot.slotAt);
    }

    private merge(slots: readonly BeltSlot[], now: number) {
        const bySlot = new Map(this.boxes.map((box) => [box.slotAt, box]));
        for (const { slotAt, box } of slots) if (box) bySlot.set(slotAt, { ...box, slotAt });
        this.boxes = [...bySlot.values()]
            .filter(({ slotAt }) => slotAt > now - KEEP_MS)
            .sort((a, b) => a.slotAt - b.slotAt);
    }
}
