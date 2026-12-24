import { reportProblem } from './error-reports';
import type { LeaderLock } from './leader-lock';
import { log } from './log';
import { sleep } from './sleep';

interface Options {
    lock: LeaderLock;
    /** How often to ask for the lock, or to renew it. Several times shorter than its life. */
    checkMs: number;
    stopping: AbortSignal;
    /** Starts the work that only one worker may do. */
    start: () => Promise<{ stop: () => Promise<void> }>;
}

/** Waits for the lock, works while it is held, and waits again after it is lost. Ends when the process stops. */
export const leadWhenPossible = async ({ lock, checkMs, stopping, start }: Options): Promise<void> => {
    while (!stopping.aborted) {
        const askedAt = Date.now();
        if (!(await lock.acquire().catch(() => false))) {
            await sleep(checkMs, stopping);
            continue;
        }
        log.info('This worker builds the belt');
        let hasFailed = false;
        try {
            const work = await start();
            await holdLock(lock, askedAt, checkMs, stopping);
            log.info('Belt stops');
            await work.stop();
        } catch (error) {
            reportProblem('Could not build the belt', error);
            hasFailed = true;
        }
        await lock.release().catch(() => undefined);
        // Gives the others a chance, and the reason some time to go away.
        if (hasFailed) await sleep(checkMs, stopping);
    }
};

/** Returns when the lock is lost or the process stops. */
const holdLock = async (lock: LeaderLock, acquiredAt: number, checkMs: number, stopping: AbortSignal) => {
    let heldUntil = acquiredAt + lock.ttlMs;
    while (!stopping.aborted) {
        const askedAt = Date.now();
        try {
            if (!(await lock.renew())) return;
            heldUntil = askedAt + lock.ttlMs;
        } catch {
            // Redis is away. The lock is still ours until it runs out.
            if (Date.now() >= heldUntil) return;
        }
        await sleep(checkMs, stopping);
    }
};
