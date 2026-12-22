import { randomUUID } from 'node:crypto';
import type Redis from 'ioredis';

const RENEW = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end`;
const RELEASE = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end`;

/** Only the worker that holds this lock builds the belt. */
export class LeaderLock {
    private readonly token = randomUUID();

    constructor(
        private readonly redis: Redis,
        private readonly key: string,
        readonly ttlMs: number,
    ) {}

    async acquire(): Promise<boolean> {
        return (await this.redis.set(this.key, this.token, 'PX', this.ttlMs, 'NX')) === 'OK';
    }

    async renew(): Promise<boolean> {
        return (await this.redis.eval(RENEW, 1, this.key, this.token, this.ttlMs)) === 1;
    }

    async release(): Promise<void> {
        await this.redis.eval(RELEASE, 1, this.key, this.token);
    }
}
