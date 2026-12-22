import { BELT_LEAD_MS, SLOT_MS, slotPosition, slotStart } from '@my-app/engine';
import type { BeltSlot } from '@my-app/types';
import { errorText, log } from '../lib/log';
import { sleep } from '../lib/sleep';
import type { EventPool, WaitingEvent } from './pool';

export interface BeltStore {
    /** Saves the box in its slot. Returns the event id, or null when the slot is already taken. */
    placeBox(minute: Date, slot: number, event: WaitingEvent): Promise<number | null>;
}

export type PublishSlot = (slot: BeltSlot) => Promise<void>;

/**
 * Fills one place of the belt every 2 seconds, some time before a box in it can reach an arm. So browsers can show it
 * coming, and nobody settles a slot that is still being saved. A slot that was missed is never filled later.
 */
export class BeltBuilder {
    private readonly stopped = new AbortController();
    private running: Promise<void> | undefined;

    constructor(
        private readonly pool: EventPool,
        private readonly store: BeltStore,
        private readonly publish: PublishSlot,
    ) {}

    start() {
        this.running ??= this.run();
    }

    async stop() {
        this.stopped.abort();
        await this.running;
    }

    private async run() {
        let last = slotStart(Date.now());
        while (true) {
            await sleep(last + SLOT_MS - Date.now(), this.stopped.signal);
            if (this.stopped.signal.aborted) return;
            const slotAt = slotStart(Date.now());
            if (slotAt <= last) continue; // The timer fired a moment early.
            last = slotAt;
            await this.fill(slotAt + BELT_LEAD_MS);
        }
    }

    async fill(slotAt: number) {
        const event = this.pool.take(slotAt - BELT_LEAD_MS);
        let box: BeltSlot['box'] = null;
        if (event) {
            const { minute, slot } = slotPosition(slotAt);
            try {
                const eventId = await this.store.placeBox(new Date(minute), slot, event);
                if (eventId === null) {
                    // Another worker has filled this slot and has published it.
                    this.pool.putBack(event);
                    return;
                }
                box = { eventId, type: event.type, title: event.title };
            } catch (error) {
                // Players must never see a box the server does not know about, so the slot stays empty.
                this.pool.putBack(event);
                log.error('Could not save a box', { error: errorText(error) });
            }
        }
        try {
            await this.publish({ slotAt, box });
        } catch (error) {
            log.error('Could not publish a slot', { error: errorText(error) });
        }
    }
}
