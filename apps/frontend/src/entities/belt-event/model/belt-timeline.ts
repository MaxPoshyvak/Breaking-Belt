import { BELT_LEAD_MS, SLOT_MS } from '@my-app/engine';
import type { BeltBox, BeltSlot, RecentBelt } from '@my-app/types';

export interface TimelineBox extends BeltBox {
    slotAt: number;
}

/**
 * What is on the belt and what time it is there. Everybody who has the same slots and the same belt time
 * sees the same picture. Not React state: the scene reads it in every frame.
 */
export class BeltTimeline {
    private boxes = new Map<number, TimelineBox>();
    /** How far this computer's clock is ahead of the belt. Null until the first message. */
    private skew: number | null = null;
    private known: number | null = null;
    private readonly listeners = new Set<() => void>();

    /** Belt time to draw, or null while nothing is known. */
    now(clock: number): number | null {
        return this.skew === null ? null : clock - this.skew;
    }

    /** Every slot up to this one is known, also the empty ones. */
    get knownUntil(): number | null {
        return this.known;
    }

    /** Oldest first. */
    list(): readonly TimelineBox[] {
        return [...this.boxes.values()];
    }

    bySlot(): ReadonlyMap<number, TimelineBox> {
        return this.boxes;
    }

    /** Called after every change. Returns the way to stop. */
    subscribe(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    /** After a (re)connect: fills the gap and sets the clock again. */
    addRecent({ now, slots }: RecentBelt, clock: number) {
        this.skew = clock - now;
        // The newest slot may still be on its way through the stream.
        this.merge(slots, now + BELT_LEAD_MS - SLOT_MS);
    }

    addSlot(slot: BeltSlot, clock: number) {
        // The message that was the fastest shows the clock difference best.
        const skew = clock - (slot.slotAt - BELT_LEAD_MS);
        if (this.skew === null || skew < this.skew) this.skew = skew;
        this.merge([slot], slot.slotAt);
    }

    /** The owner of the factory decides when a box is not needed any more. */
    forgetBefore(slotAt: number) {
        for (const key of this.boxes.keys()) if (key < slotAt) this.boxes.delete(key);
    }

    private merge(slots: readonly BeltSlot[], knownUntil: number) {
        for (const { slotAt, box } of slots) if (box) this.boxes.set(slotAt, { ...box, slotAt });
        this.boxes = new Map([...this.boxes].sort(([a], [b]) => a - b));
        this.known = Math.max(this.known ?? 0, knownUntil);
        for (const listener of this.listeners) listener();
    }
}
