import type Redis from 'ioredis';

type Write = (message: string) => void;

const reasonOf = (error: Error): string => error.message || (error as NodeJS.ErrnoException).code || error.name;

/** ioredis reports every failed attempt. One line per problem is enough, and one more when Redis is back. */
export const watchRedis = (redis: Redis, onProblem: Write, onBack: Write) => {
    let problem: string | undefined;
    redis.on('error', (error: Error) => {
        const reason = reasonOf(error);
        if (reason === problem) return;
        problem = reason;
        onProblem(`No connection to Redis (${reason}). Trying again until it is back. Locally: is Docker running?`);
    });
    redis.on('ready', () => {
        if (problem) onBack('Redis is back');
        problem = undefined;
    });
};
