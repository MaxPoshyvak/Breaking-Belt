import Redis from 'ioredis';
import { readEnv } from './config/env';
import { startJobs } from './jobs/jobs';
import { LeaderLock } from './lib/leader-lock';
import { log } from './lib/log';
import { sleep } from './lib/sleep';
import { watchRedis } from './lib/watch-redis';
import { createPrisma, WorldStore } from './store/world-store';
import { World } from './world/world';

const LOCK_TTL_MS = 15_000;
const LOCK_CHECK_MS = 5_000;
const MINUTE_MS = 60_000;

const env = readEnv();
const redis = new Redis(env.REDIS_URL);
watchRedis(redis, log.error, log.info);
const prisma = createPrisma(env.DATABASE_URL);
const store = new WorldStore(prisma);
const lock = new LeaderLock(redis, 'belt:leader', LOCK_TTL_MS);

const stopping = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stopping.abort());

/** Runs the world while this process holds the lock. */
const lead = async () => {
    const world = new World(store, redis, `BreakingBelt/1.0 (+${env.PUBLIC_URL})`);
    await world.start();
    const jobs = await startJobs(env.REDIS_URL, [
        { name: 'poll-stories', everyMs: 5 * MINUTE_MS, run: () => world.pollStories() },
        // Every hour, so a worker that was off at midnight still sets the prices of the day.
        { name: 'update-prices', everyMs: 60 * MINUTE_MS, run: () => store.updatePrices(new Date()) },
        {
            name: 'delete-old',
            everyMs: 60 * MINUTE_MS,
            run: async () => log.info('Old history deleted', await store.deleteOld(new Date())),
        },
    ]);

    let heldUntil = Date.now() + LOCK_TTL_MS;
    while (!stopping.signal.aborted) {
        await sleep(LOCK_CHECK_MS, stopping.signal);
        if (stopping.signal.aborted) break;
        const askedAt = Date.now();
        try {
            if (!(await lock.renew())) break;
            heldUntil = askedAt + LOCK_TTL_MS;
        } catch {
            // Redis is away. The lock is still ours until it runs out.
            if (Date.now() >= heldUntil) break;
        }
    }
    log.info('Belt stops');
    await Promise.all([world.stop(), jobs.stop()]);
    await lock.release().catch(() => undefined);
};

log.info('Worker started');
while (!stopping.signal.aborted) {
    const leader = await lock.acquire().catch(() => false);
    if (leader) {
        log.info('This worker builds the belt');
        await lead();
    } else {
        await sleep(LOCK_CHECK_MS, stopping.signal);
    }
}
await prisma.$disconnect();
redis.disconnect();
log.info('Worker stopped');
process.exit(0);
