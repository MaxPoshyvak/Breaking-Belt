import { createParser } from 'eventsource-parser';
import { errorText, log } from '../../lib/log';
import { outages } from '../../lib/outages';
import { sleep } from '../../lib/sleep';

export interface StreamOptions {
    url: string;
    userAgent: string;
    /** Where to continue from after a restart. */
    lastEventId?: string;
    onMessage: (data: string) => void;
    /** First wait after a break. Doubles up to a minute while the stream does not come back. */
    backoffMs?: number;
    /** The stream sends many events a second, so silence this long means the connection is dead. */
    silenceMs?: number;
}

const MAX_BACKOFF_MS = 60_000;

/** One long-lived connection to an SSE stream. The server closes it every 15 minutes, which is normal. */
export class WikipediaStream {
    lastEventId: string | undefined;
    private readonly stopped = new AbortController();
    private running: Promise<void> | undefined;

    constructor(private readonly options: StreamOptions) {
        this.lastEventId = options.lastEventId;
    }

    start() {
        this.running ??= this.run();
    }

    async stop() {
        this.stopped.abort();
        await this.running;
    }

    private async run() {
        const first = this.options.backoffMs ?? 1000;
        let wait = first;
        while (!this.stopped.signal.aborted) {
            let received: number;
            let reason: unknown = 'no messages';
            try {
                received = await this.read();
                log.info('Wikipedia stream closed', { received });
            } catch (error) {
                if (this.stopped.signal.aborted) return;
                received = error instanceof BrokenStream ? error.received : 0;
                reason = error;
                log.warn('Wikipedia stream broke', { received, error: errorText(error) });
            }
            if (received > 0) outages.worked('wikipedia');
            else outages.failed('wikipedia', reason);
            wait = received > 0 ? first : Math.min(wait * 2, MAX_BACKOFF_MS);
            // A little randomness, so many clients do not come back in the same moment.
            await sleep(wait * (0.75 + Math.random() / 2), this.stopped.signal);
        }
    }

    /** Reads one connection to its end. Returns how many messages it gave. */
    private async read(): Promise<number> {
        const { url, userAgent, onMessage, silenceMs = 60_000 } = this.options;
        const silence = new AbortController();
        let timer = setTimeout(() => silence.abort(new Error('silent for too long')), silenceMs);
        let received = 0;
        try {
            const headers: Record<string, string> = { Accept: 'text/event-stream', 'User-Agent': userAgent };
            if (this.lastEventId) headers['Last-Event-ID'] = this.lastEventId;
            const response = await fetch(url, {
                headers,
                signal: AbortSignal.any([this.stopped.signal, silence.signal]),
            });
            if (!response.ok || !response.body) {
                await response.body?.cancel();
                // The place we ask for may be too old or unreadable. Start from now next time.
                if (response.status === 400) this.lastEventId = undefined;
                throw new Error(`HTTP ${response.status}`);
            }

            const parser = createParser({
                onEvent: (event) => {
                    received += 1;
                    onMessage(event.data);
                    // Only after the message is handled, so a break never skips one.
                    if (event.id) this.lastEventId = event.id;
                },
            });
            const decoder = new TextDecoder();
            for await (const chunk of response.body) {
                clearTimeout(timer);
                timer = setTimeout(() => silence.abort(new Error('silent for too long')), silenceMs);
                parser.feed(decoder.decode(chunk, { stream: true }));
            }
            return received;
        } catch (error) {
            throw new BrokenStream(errorText(error), received);
        } finally {
            clearTimeout(timer);
        }
    }
}

class BrokenStream extends Error {
    constructor(
        message: string,
        readonly received: number,
    ) {
        super(message);
    }
}
