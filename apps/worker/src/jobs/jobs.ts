import { Queue, Worker } from 'bullmq';
import { reportProblem } from '../lib/error-reports';
import { errorText, log } from '../lib/log';
import { outages } from '../lib/outages';

export interface Job {
    name: string;
    everyMs: number;
    /** The other site this job reads. Its short breaks are not our problem. */
    source?: string;
    run: () => Promise<void>;
}

/**
 * Repeating work. Every job can run twice or be retried without harm.
 * Jobs of one queue wait for each other, different queues do not.
 */
export const startJobs = async (
    redisUrl: string,
    queueName: string,
    jobs: Job[],
    { retryMs = 5000 }: { retryMs?: number } = {},
): Promise<{ stop: () => Promise<void> }> => {
    const connection = { url: redisUrl, maxRetriesPerRequest: null };
    const queue = new Queue(queueName, { connection });
    const worker = new Worker(queueName, async ({ name }) => jobs.find((job) => job.name === name)?.run(), { connection });

    queue.on('error', (error) => reportProblem('Job queue error', error));
    worker.on('error', (error) => reportProblem('Job worker error', error));
    const sourceOf = (name: string | undefined) => jobs.find((job) => job.name === name)?.source;
    worker.on('completed', ({ name }) => {
        const source = sourceOf(name);
        if (source) outages.worked(source);
    });
    worker.on('failed', (job, error) => {
        const source = sourceOf(job?.name);
        const willRetry = job !== undefined && job.attemptsMade < (job.opts.attempts ?? 1);
        if (!source && !willRetry) return reportProblem('Job failed', error, { job: job?.name });
        log.error('Job failed', { job: job?.name, error: errorText(error) });
        if (source) outages.failed(source, error);
    });

    for (const { name, everyMs } of jobs) {
        await queue.upsertJobScheduler(
            name,
            { every: everyMs },
            {
                name,
                opts: {
                    attempts: 3,
                    backoff: { type: 'exponential', delay: retryMs },
                    removeOnComplete: true,
                    removeOnFail: 50,
                },
            },
        );
    }
    return {
        stop: async () => {
            await worker.close();
            await queue.close();
        },
    };
};
