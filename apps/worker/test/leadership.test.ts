import { afterAll, describe, expect, test } from 'bun:test';
import Redis from 'ioredis';
import { LeaderLock } from '../src/lib/leader-lock';
import { leadWhenPossible } from '../src/lib/leadership';
import { sleep } from '../src/lib/sleep';

const redisUrl = process.env.TEST_REDIS_URL;
const TTL_MS = 300;
const CHECK_MS = 50;

describe.skipIf(!redisUrl)('leadership', () => {
    const redis = new Redis(redisUrl ?? 'redis://none', { lazyConnect: true });
    afterAll(() => redis.disconnect());

    const until = async (isTrue: () => boolean) => {
        for (let i = 0; i < 200 && !isTrue(); i++) await sleep(10);
        expect(isTrue()).toBe(true);
    };
    /** A worker of this test. `events` is shared, so the order can be checked. */
    const addWorker = (name: string, key: string, events: string[], fails = 0) => {
        const stopping = new AbortController();
        const lock = new LeaderLock(redis, key, TTL_MS);
        const done = leadWhenPossible({
            lock,
            checkMs: CHECK_MS,
            stopping: stopping.signal,
            start: async () => {
                if (fails-- > 0) throw new Error('the database is away');
                events.push(`${name} starts`);
                return { stop: async () => void events.push(`${name} stops`) };
            },
        });
        return {
            stop: () => {
                stopping.abort();
                return done;
            },
        };
    };

    test('a worker that stops hands the belt over', async () => {
        const events: string[] = [];
        const key = `test:leader:${crypto.randomUUID()}`;
        const first = addWorker('first', key, events);
        await until(() => events.length === 1);
        const second = addWorker('second', key, events);
        await sleep(TTL_MS * 2);
        expect(events).toEqual(['first starts']);
        await first.stop();
        await until(() => events.length === 3);
        await second.stop();
        expect(events).toEqual(['first starts', 'first stops', 'second starts', 'second stops']);
    });

    test('when a worker dies without a word, another one takes over', async () => {
        const events: string[] = [];
        const key = `test:leader:${crypto.randomUUID()}`;
        // It took the lock and never came back to renew it.
        expect(await new LeaderLock(redis, key, TTL_MS).acquire()).toBe(true);
        const second = addWorker('second', key, events);
        await until(() => events.length === 1);
        await second.stop();
        expect(events).toEqual(['second starts', 'second stops']);
    });

    test('a worker that has lost the lock stops its work', async () => {
        const events: string[] = [];
        const key = `test:leader:${crypto.randomUUID()}`;
        const first = addWorker('first', key, events);
        await until(() => events.length === 1);
        await redis.set(key, 'somebody else', 'PX', 5000);
        await until(() => events.length === 2);
        expect(events).toEqual(['first starts', 'first stops']);
        await first.stop();
        expect(await redis.get(key)).toBe('somebody else');
        await redis.del(key);
    });

    test('a worker that could not start tries again', async () => {
        const events: string[] = [];
        const worker = addWorker('first', `test:leader:${crypto.randomUUID()}`, events, 2);
        await until(() => events.length === 1);
        await worker.stop();
        expect(events).toEqual(['first starts', 'first stops']);
    });
});
