import { Queue, Worker } from 'bullmq';
import { errorText, log } from '../lib/log';

export interface Job {
    name: string;
    everyMs: number;
    run: () => Promise<void>;
}

/**
 * Repeating work. Every job can run twice or be retried without harm.
 * Jobs of one queue wait for each other, different queues do not.
 */
export const startJobs = async (redisUrl: string, queueName: string, jobs: Job[]): Promise<{ stop: () => Promise<void> }> => {
    const connection = { url: redisUrl, maxRetriesPerRequest: null };
    const queue = new Queue(queueName, { connection });
    const worker = new Worker(queueName, async ({ name }) => jobs.find((job) => job.name === name)?.run(), { connection });

    queue.on('error', (error) => log.error('Job queue error', { error: errorText(error) }));
    worker.on('error', (error) => log.error('Job worker error', { error: errorText(error) }));
    worker.on('failed', (job, error) => log.error('Job failed', { job: job?.name, error: errorText(error) }));

    for (const { name, everyMs } of jobs) {
        await queue.upsertJobScheduler(
            name,
            { every: everyMs },
            {
                name,
                opts: {
                    attempts: 3,
                    backoff: { type: 'exponential', delay: 5000 },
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
