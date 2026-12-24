import { afterEach, describe, expect, test } from 'bun:test';
import { close, init } from 'hubsnag/node';
import { startJobs } from '../src/jobs/jobs';

/** Needs a real Redis. CI has one; locally set TEST_REDIS_URL. */
const redisUrl = process.env.TEST_REDIS_URL;

afterEach(() => close());

describe.skipIf(!redisUrl)('repeating jobs', () => {
    test(
        'a job of ours is reported after the last try, and a failed try of another site is not',
        async () => {
            const reports: string[] = [];
            init({
                apiKey: 'ph_test',
                endpoint: 'http://hub.example',
                captureGlobalErrors: false,
                beforeSend: ({ message }) => (reports.push(message), null),
            });
            const queue = `test-${Date.now()}`;
            const tries = { ours: 0, theirs: 0 };
            const jobs = await startJobs(
                redisUrl!,
                queue,
                [
                    { name: 'ours', everyMs: 600_000, run: async () => { tries.ours += 1; throw new Error('ours broke'); } },
                    { name: 'theirs', everyMs: 600_000, source: 'site', run: async () => { tries.theirs += 1; throw new Error('HTTP 500'); } },
                ],
                { retryMs: 20 },
            );
            const deadline = Date.now() + 10_000;
            while ((tries.ours < 3 || tries.theirs < 3 || reports.length === 0) && Date.now() < deadline) await Bun.sleep(20);
            await jobs.stop();
            expect(tries).toEqual({ ours: 3, theirs: 3 });
            expect(reports).toEqual(['ours broke']);
        },
        15_000,
    );
});
