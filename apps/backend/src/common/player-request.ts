import type { Request } from 'express';

/** `userId` is set by `AccessGuard`, so a request without it has not shown a token. */
export type PlayerRequest = Request & { userId?: string };
