import { timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, Module } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CLIENT_IP_HEADER, SERVER_SECRET_HEADER } from '@my-app/types';
import { ENV, type Env } from '../config/env';
import type { PlayerRequest } from './player-request';

const MINUTE_MS = 60_000;

/** New guests from one address. A family or an office shares one. */
export const GUEST_LIMIT = { default: { limit: 20, ttl: 60 * MINUTE_MS } };
export const REFRESH_LIMIT = { default: { limit: 60, ttl: MINUTE_MS } };
export const OAUTH_LIMIT = { default: { limit: 20, ttl: MINUTE_MS } };
/** Changes of one factory. */
export const FACTORY_LIMIT = { default: { limit: 120, ttl: MINUTE_MS } };

const isSame = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Counts requests per player, or per address while there is no player yet. */
@Injectable()
export class LimitGuard extends ThrottlerGuard {
    @Inject(ENV) private readonly env: Env;

    protected async getTracker(request: PlayerRequest): Promise<string> {
        if (request.userId) return request.userId;
        // Sign-in goes through the game server. Its own address is the same for everybody.
        const secret = request.get(SERVER_SECRET_HEADER) ?? '';
        const client = request.get(CLIENT_IP_HEADER);
        return client && isSame(secret, this.env.SERVER_SECRET) ? client : (request.ip ?? 'unknown');
    }
}

/** Kept in memory: there is one API process. */
@Module({
    imports: [ThrottlerModule.forRoot({ throttlers: [FACTORY_LIMIT.default] })],
    exports: [ThrottlerModule],
})
export class LimitsModule {}
