import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createStarterFactory, GUEST_KEEP_MINUTES } from '@my-app/engine';
import type { AuthTokens } from '@my-app/types';
import { apiError } from '../../common/api-error';
import { toRows } from '../factory/factory.rows';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token.service';

const KEEP_MS = GUEST_KEEP_MINUTES * 60_000;

@Injectable()
export class AuthService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly tokens: TokenService,
    ) {}

    /** A new guest with the starter factory they have been looking at since `openedAt`. */
    async createGuest(openedAt: number): Promise<AuthTokens> {
        const now = Date.now();
        const start = Math.min(now, Math.max(openedAt, now - KEEP_MS));
        const { lines, stacks, ...factory } = toRows(createStarterFactory(start));
        const user = await this.prisma.user.create({
            data: {
                factory: {
                    create: {
                        ...factory,
                        lines: { createMany: { data: lines } },
                        stacks: { createMany: { data: stacks } },
                    },
                },
            },
        });
        return this.tokens.issue(user.id, user.tokenVersion);
    }

    /** Both tokens are new, so an active player never has to sign in again. */
    async refresh(refreshToken: string): Promise<AuthTokens> {
        const { sub, version } = this.tokens.verify(refreshToken, 'refresh');
        const user = await this.prisma.user.findUnique({ where: { id: sub } });
        if (!user || user.tokenVersion !== version) {
            throw new UnauthorizedException(apiError('UNAUTHORIZED', 'The session has ended'));
        }
        return this.tokens.issue(user.id, user.tokenVersion);
    }
}
