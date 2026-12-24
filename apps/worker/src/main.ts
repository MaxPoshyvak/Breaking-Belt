import { captureException, flush } from 'hubsnag/node';
import Redis from 'ioredis';
import { readEnv } from './config/env';
import { startJobs } from './jobs/jobs';
import { startErrorReports } from './lib/error-reports';
import { LeaderLock } from './lib/leader-lock';
import { leadWhenPossible } from './lib/leadership';
import { log } from './lib/log';
import { watchRedis } from './lib/watch-redis';
import { NoticeStore } from './notices/notice-store';
import { Notifier } from './notices/notifier';
import { StartReplies } from './notices/start-replies';
import { TelegramBot } from './notices/telegram-bot';
import { createPrisma, WorldStore } from './store/world-store';
import { World } from './world/world';

const LOCK_TTL_MS = 15_000;
const LOCK_CHECK_MS = 5_000;
const MINUTE_MS = 60_000;

const env = readEnv();
startErrorReports(env);
const redis = new Redis(env.REDIS_URL);
watchRedis(
    redis,
    (message) => {
        log.error(message);
        captureException({ name: 'RedisError', message });
    },
    log.info,
);
const prisma = createPrisma(env.DATABASE_URL);
const store = new WorldStore(prisma);
const lock = new LeaderLock(redis, 'belt:leader', LOCK_TTL_MS);

const stopping = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stopping.abort());

/** Messages have a queue of their own, so a slow news feed never holds them back. */
const startNotices = async () => {
    if (!env.TELEGRAM_BOT_TOKEN) {
        log.info('No bot token, so nobody gets Telegram messages');
        return undefined;
    }
    const notices = new NoticeStore(prisma);
    const bot = new TelegramBot(env.TELEGRAM_BOT_TOKEN);
    const notifier = new Notifier(notices, bot, env.PUBLIC_URL);
    const jobs = await startJobs(env.REDIS_URL, 'notices', [
        { name: 'send-notices', everyMs: 10_000, run: () => notifier.sendNotices(new Date()) },
        { name: 'send-welcomes', everyMs: 10_000, run: () => notifier.sendWelcomes(new Date()) },
        { name: 'send-digests', everyMs: MINUTE_MS, run: () => notifier.sendDigests(new Date()) },
    ]);
    // Telegram gives each message to one reader. A worker on a computer of a developer must not take them from the live one.
    const replies = env.NODE_ENV === 'production' ? new StartReplies(notices, bot, env.PUBLIC_URL) : undefined;
    replies?.start();
    return { stop: async () => void (await Promise.all([jobs.stop(), replies?.stop()])) };
};

const start = async () => {
    const world = new World(store, redis, `BreakingBelt/1.0 (+${env.PUBLIC_URL})`);
    await world.start();
    try {
        const jobs = await startJobs(env.REDIS_URL, 'world', [
            { name: 'poll-stories', everyMs: 5 * MINUTE_MS, run: () => world.pollStories() },
            { name: 'poll-earthquakes', everyMs: 5 * MINUTE_MS, source: 'usgs', run: () => world.pollEarthquakes() },
            { name: 'poll-launches', everyMs: 30 * MINUTE_MS, source: 'launch library', run: () => world.pollLaunches() },
            // Every hour, so a worker that was off at midnight still sets the prices of the day.
            { name: 'update-prices', everyMs: 60 * MINUTE_MS, run: () => store.updatePrices(new Date()) },
            {
                name: 'delete-old',
                everyMs: 60 * MINUTE_MS,
                run: async () => log.info('Old data deleted', await store.deleteOld(new Date())),
            },
        ]);
        const notices = await startNotices();
        return { stop: async () => void (await Promise.all([world.stop(), jobs.stop(), notices?.stop()])) };
    } catch (error) {
        await world.stop();
        throw error;
    }
};

log.info('Worker started');
await leadWhenPossible({ lock, checkMs: LOCK_CHECK_MS, stopping: stopping.signal, start });
await prisma.$disconnect();
redis.disconnect();
log.info('Worker stopped');
await flush(2000);
process.exit(0);
