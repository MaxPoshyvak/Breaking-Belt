import { createHash, randomBytes } from 'node:crypto';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma, toRows } from '@my-app/database';
import { createStarterFactory, GUEST_KEEP_MINUTES, REPLACED_GUEST_KEEP_DAYS } from '@my-app/engine';
import type { AuthTokens, OauthRequest, UpgradeToken } from '@my-app/types';
import { apiError } from '../../common/api-error';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderTokens, type ProvenIdentity } from './provider-tokens';
import { TokenService } from './token.service';

const KEEP_MS = GUEST_KEEP_MINUTES * 60_000;
const REPLACED_KEEP_MS = REPLACED_GUEST_KEEP_DAYS * 86_400_000;
const UPGRADE_MS = 10 * 60_000;

type Tx = Prisma.TransactionClient;
interface Player {
    id: string;
    tokenVersion: number;
}

const hashOf = (token: string) => createHash('sha256').update(token).digest('hex');
const isDuplicate = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** The factory somebody new has been looking at since `openedAt`. */
const starterFactory = (openedAt: number): Prisma.UserCreateInput['factory'] => {
    const now = Date.now();
    const start = Math.min(now, Math.max(openedAt, now - KEEP_MS));
    const { lines, machines, stacks, ...factory } = toRows(createStarterFactory(start));
    return {
        create: {
            ...factory,
            lines: { createMany: { data: lines } },
            machines: { createMany: { data: machines } },
            stacks: { createMany: { data: stacks } },
        },
    };
};

@Injectable()
export class AuthService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly tokens: TokenService,
        private readonly providers: ProviderTokens,
    ) {}

    async createGuest(openedAt: number): Promise<AuthTokens> {
        return this.issue(await this.prisma.user.create({ data: { factory: starterFactory(openedAt) } }));
    }

    /** Both tokens are new, so an active player never has to sign in again. */
    async refresh(refreshToken: string): Promise<AuthTokens> {
        const { sub, version } = this.tokens.verify(refreshToken, 'refresh');
        const user = await this.prisma.user.findUnique({ where: { id: sub } });
        if (!user || user.tokenVersion !== version) {
            throw new UnauthorizedException(apiError('UNAUTHORIZED', 'The session has ended'));
        }
        return this.issue(user);
    }

    /** The player is about to leave for the page of a provider. A newer token makes the older one useless. */
    async createUpgradeToken(userId: string): Promise<UpgradeToken> {
        const upgradeToken = randomBytes(32).toString('base64url');
        const data = { tokenHash: hashOf(upgradeToken), expiresAt: new Date(Date.now() + UPGRADE_MS) };
        await this.prisma.upgradeToken.upsert({ where: { userId }, create: { ...data, userId }, update: data });
        return { upgradeToken };
    }

    /** The player is back from the provider. Accounts are never found or merged by email. */
    async signIn({ provider, token, upgradeToken, openedAt = Date.now() }: OauthRequest): Promise<AuthTokens> {
        const playerId = upgradeToken ? await this.takeUpgradeToken(upgradeToken) : null;
        const identity = await this.providers.verify(provider, token);
        const run = () => this.prisma.$transaction((tx) => this.enter(tx, identity, playerId, openedAt));
        try {
            return this.issue(await run());
        } catch (error) {
            // The same identity has just been saved by a parallel request. Now it will be found.
            if (!isDuplicate(error)) throw error;
            return this.issue(await run());
        }
    }

    async signOutEverywhere(userId: string): Promise<void> {
        await this.prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
    }

    private issue({ id, tokenVersion }: Player): AuthTokens {
        return this.tokens.issue(id, tokenVersion);
    }

    private async takeUpgradeToken(token: string): Promise<string> {
        const [row] = await this.prisma.$queryRaw<{ userId: string }[]>`
            DELETE FROM "UpgradeToken" WHERE "tokenHash" = ${hashOf(token)} AND "expiresAt" > ${new Date()}
            RETURNING "userId"`;
        if (!row) throw new UnauthorizedException(apiError('SIGN_IN_EXPIRED', 'The sign-in took too long'));
        return row.userId;
    }

    private async enter(tx: Tx, proven: ProvenIdentity, playerId: string | null, openedAt: number): Promise<Player> {
        const { provider, providerUserId, telegramId } = proven;
        // The bot may write after every sign-in with Telegram, also when it was blocked before.
        const access = { telegramId, canMessage: telegramId !== null };
        const player = playerId ? await this.lock(tx, playerId) : null;
        const known = await tx.identity.findUnique({
            where: { provider_providerUserId: { provider, providerUserId } },
            include: { user: true },
        });

        if (known) {
            const isOther = player !== null && player.id !== known.userId;
            if (isOther && !player.isGuest) {
                throw new ConflictException(apiError('IDENTITY_TAKEN', 'This identity belongs to another account'));
            }
            await tx.identity.update({ where: { id: known.id }, data: access });
            if (isOther) {
                const deleteAfter = new Date(Date.now() + REPLACED_KEEP_MS);
                await tx.user.update({ where: { id: player.id }, data: { deleteAfter } });
            }
            return known.user;
        }

        const identity = { provider, providerUserId, ...access };
        if (!player) {
            return tx.user.create({
                data: { isGuest: false, factory: starterFactory(openedAt), identities: { create: identity } },
            });
        }
        if (await tx.identity.findUnique({ where: { userId_provider: { userId: player.id, provider } } })) {
            throw new ConflictException(apiError('ALREADY_CONNECTED', 'Another identity of this provider is connected'));
        }
        return tx.user.update({
            where: { id: player.id },
            data: { isGuest: false, deleteAfter: null, identities: { create: identity } },
        });
    }

    /** Two sign-ins of one player go one after another. */
    private async lock(tx: Tx, id: string) {
        await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${id}::uuid FOR UPDATE`;
        const player = await tx.user.findUnique({ where: { id } });
        if (!player) throw new UnauthorizedException(apiError('SIGN_IN_EXPIRED', 'The player does not exist any more'));
        return player;
    }
}
