import { BELT_CHANNEL, type NewEvent } from '@my-app/types';
import type Redis from 'ioredis';
import { WIKIPEDIA_STREAM_URL } from '../config/sources';
import { errorText, log } from '../lib/log';
import { pollStories } from '../sources/ai/poll';
import { classifyChange } from '../sources/wikipedia/classify';
import { HotTopics } from '../sources/wikipedia/hot-topics';
import { MassAuthors } from '../sources/wikipedia/mass-authors';
import { WikipediaStream } from '../sources/wikipedia/stream';
import type { WorldStore } from '../store/world-store';
import { BeltBuilder } from './belt';
import { isObscene } from './blocklist';
import { DayCounters } from './counters';
import { EventPool } from './pool';

/** After a longer break the stream starts from now. */
const POSITION_MAX_AGE_MS = 3_600_000;
const SAVE_EVERY_MS = 60_000;

/** Everything that must exist only once: the Wikipedia connection, the counters and the belt. */
export class World {
    private readonly pool = new EventPool();
    private readonly counters = new DayCounters();
    private readonly hotTopics = new HotTopics();
    private readonly massAuthors = new MassAuthors();
    private readonly belt: BeltBuilder;
    private stream: WikipediaStream | undefined;
    /** The place in the stream as it is in the database. */
    private savedPosition: string | null = null;
    private saveTimer: ReturnType<typeof setInterval> | undefined;
    private received = 0;
    private bad = 0;

    constructor(
        private readonly store: WorldStore,
        private readonly redis: Redis,
        private readonly userAgent: string,
    ) {
        this.belt = new BeltBuilder(this.pool, store, async (slot) => {
            await redis.publish(BELT_CHANNEL, JSON.stringify(slot));
        });
    }

    async start() {
        const now = new Date();
        await this.store.renumberSlots(now);
        const saved = await this.store.getPosition();
        this.savedPosition = saved?.position ?? null;
        for (const { source, title, occurredAt } of await this.store.getHotTopics(now)) {
            this.hotTopics.remember(`${source}:${title}`, occurredAt.getTime());
        }
        const isFresh = saved !== null && now.getTime() - saved.savedAt.getTime() < POSITION_MAX_AGE_MS;
        this.stream = new WikipediaStream({
            url: WIKIPEDIA_STREAM_URL,
            userAgent: this.userAgent,
            lastEventId: isFresh ? saved.position : undefined,
            onMessage: (data) => this.onChange(data),
        });
        this.stream.start();
        this.belt.start();
        this.saveTimer = setInterval(() => void this.save(), SAVE_EVERY_MS);
    }

    async stop() {
        clearInterval(this.saveTimer);
        await Promise.all([this.belt.stop(), this.stream?.stop()]);
        await this.save();
    }

    /** Runs as a job every 5 minutes. A story that is already known is skipped, so a retry is safe. */
    async pollStories() {
        let added = 0;
        for (const { event, key } of await pollStories(this.userAgent, Date.now())) {
            const id = await this.store.addStory(event, key);
            if (id === null) continue;
            added += 1;
            this.accept({ ...event, id });
        }
        log.info('AI stories checked', { added });
    }

    private onChange(data: string) {
        this.received += 1;
        const result = classifyChange(data, this.hotTopics, this.massAuthors);
        if (result.status === 'bad') this.bad += 1;
        if (result.status === 'ok') for (const event of result.events) this.accept(event);
    }

    private accept(event: NewEvent & { id?: number }) {
        this.counters.add(event.type, event.occurredAt);
        if (!isObscene(event.title)) this.pool.add(event, Date.now());
    }

    /** Saves the counters together with the place in the stream they belong to. */
    private async save() {
        const counts = this.counters.take();
        const position = this.stream?.lastEventId;
        const { received, bad } = this;
        this.received = 0;
        this.bad = 0;
        log.info('Last minute', { received, bad, counts: Object.fromEntries(counts.map((c) => [c.type, c.count])) });
        try {
            const move = position ? { from: this.savedPosition, to: position } : undefined;
            if (await this.store.saveCounts(counts, move)) {
                this.savedPosition = position ?? this.savedPosition;
                return;
            }
            // Better to lose a minute of counters than to count it twice.
            log.warn('Another worker has saved the counters, ours are dropped');
            this.savedPosition = (await this.store.getPosition())?.position ?? null;
        } catch (error) {
            this.counters.restore(counts);
            log.error('Could not save the counters', { error: errorText(error) });
        }
    }
}
