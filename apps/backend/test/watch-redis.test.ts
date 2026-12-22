import { expect, test } from 'bun:test';
import { EventEmitter } from 'node:events';
import type Redis from 'ioredis';
import { watchRedis } from '../src/common/watch-redis';

test('a Redis problem is logged once, with a reason, and again only after a recovery', () => {
    const redis = new EventEmitter();
    const lines: string[] = [];
    watchRedis(redis as unknown as Redis, (line) => lines.push(line), (line) => lines.push(line));

    // Node gives an empty message when "localhost" fails on both IPv6 and IPv4.
    const refused = () => redis.emit('error', Object.assign(new AggregateError([], ''), { code: 'ECONNREFUSED' }));
    redis.emit('ready');
    refused();
    refused();
    redis.emit('ready');
    refused();

    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('ECONNREFUSED');
    expect(lines[1]).toBe('Redis is back');
});
