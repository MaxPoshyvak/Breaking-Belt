import { captureException } from 'hubsnag/node';
import { errorText } from './log';

const HOUR_MS = 3_600_000;

/** Other sites fail for a minute all the time. Only one that fails for an hour needs a look. */
export class Outages {
    private readonly failing = new Map<string, { since: number; isReported: boolean }>();

    constructor(private readonly report: (problem: { name: string; message: string }, data: { reason: string }) => void) {}

    failed(source: string, error: unknown, now = Date.now()) {
        const outage = this.failing.get(source) ?? { since: now, isReported: false };
        this.failing.set(source, outage);
        if (outage.isReported || now - outage.since < HOUR_MS) return;
        outage.isReported = true;
        this.report({ name: 'SourceIsDown', message: `No answer for an hour: ${source}` }, { reason: errorText(error) });
    }

    worked(source: string) {
        this.failing.delete(source);
    }
}

export const outages = new Outages(captureException);
