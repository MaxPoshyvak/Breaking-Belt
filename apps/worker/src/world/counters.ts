import type { EventType } from '@my-app/types';

export interface DayCount {
    type: EventType;
    /** UTC day, YYYY-MM-DD. */
    day: string;
    count: number;
}

/** Daily counters per type, counted before sampling. Kept in memory and saved once a minute. */
export class DayCounters {
    private counts = new Map<string, DayCount>();

    add(type: EventType, at: Date, count = 1) {
        const day = at.toISOString().slice(0, 10);
        const key = `${type} ${day}`;
        const entry = this.counts.get(key);
        if (entry) entry.count += count;
        else this.counts.set(key, { type, day, count });
    }

    /** Takes what has been counted so far. If saving fails, give it back with `restore`. */
    take(): DayCount[] {
        const taken = [...this.counts.values()];
        this.counts = new Map();
        return taken;
    }

    restore(counts: DayCount[]) {
        for (const { type, day, count } of counts) this.add(type, new Date(day), count);
    }
}
