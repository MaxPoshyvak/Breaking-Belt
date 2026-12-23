import { WIKIPEDIA_MIX } from '@my-app/engine';
import type { EventType, NewEvent } from '@my-app/types';

/** A story is stored as soon as it is found, so it already has an id. A Wikipedia event gets one on the belt. */
export type WaitingEvent = NewEvent & { id?: number };

type WikipediaType = keyof typeof WIKIPEDIA_MIX;
const WIKIPEDIA_TYPES = Object.keys(WIKIPEDIA_MIX) as WikipediaType[];
/** These go first, in this order. */
const PRIORITY = ['ai_release', 'rocket_launch', 'ai_news', 'hot_topic', 'earthquake'] as const satisfies EventType[];

/** "Recent" for the belt. After a break the stream replays the past: that is counted, but not put on the belt. */
const RECENT_MS = 5 * 60_000;
const MAX_WAITING = 200;

const isWikipediaType = (type: EventType): type is WikipediaType => type in WIKIPEDIA_MIX;

/** Events that wait for a free place on the belt. */
export class EventPool {
    private readonly waiting = new Map<EventType, WaitingEvent[]>();

    constructor(private readonly random: () => number = Math.random) {}

    add(event: WaitingEvent, now: number) {
        if (event.source.endsWith('wiki') && event.occurredAt.getTime() < now - RECENT_MS) return;
        const queue = this.queue(event.type);
        queue.push(event);
        if (isWikipediaType(event.type) && queue.length > MAX_WAITING) queue.shift();
    }

    /** Puts an event back to the front when it could not be placed. */
    putBack(event: WaitingEvent) {
        this.queue(event.type).unshift(event);
    }

    /** Picks the event for the next slot (docs/spec.md §5.3). Null means the slot stays empty. */
    take(now: number): WaitingEvent | null {
        for (const type of PRIORITY) {
            const next = this.queue(type).shift();
            if (next) return next;
        }

        const ready = WIKIPEDIA_TYPES.filter((type) => {
            const fresh = this.queue(type).filter((event) => event.occurredAt.getTime() >= now - RECENT_MS);
            this.waiting.set(type, fresh);
            return fresh.length > 0;
        });
        let roll = this.random() * ready.reduce((sum, type) => sum + WIKIPEDIA_MIX[type], 0);
        for (const type of ready) {
            roll -= WIKIPEDIA_MIX[type];
            if (roll > 0 && type !== ready.at(-1)) continue;
            const queue = this.queue(type);
            return queue.splice(Math.floor(this.random() * queue.length), 1)[0] ?? null;
        }
        return null;
    }

    private queue(type: EventType): WaitingEvent[] {
        let queue = this.waiting.get(type);
        if (!queue) this.waiting.set(type, (queue = []));
        return queue;
    }
}
