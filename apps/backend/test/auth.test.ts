import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
    CLIENT_IP_HEADER,
    SERVER_SECRET_HEADER,
    type AuthTokens,
    type FactoryView,
    type Me,
    type OauthRequest,
    type UpgradeToken,
} from '@my-app/types';
import type { PrismaService } from '../src/modules/prisma/prisma.service';
import { startFakeProviders } from './fake-providers';
import { databaseUrl, redisUrl, startApi, testEnv } from './start-api';

describe.skipIf(!databaseUrl || !redisUrl)('accounts', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    let api: string;
    let providers: Awaited<ReturnType<typeof startFakeProviders>>;

    beforeAll(async () => {
        providers = await startFakeProviders();
        ({ app, url: api, prisma } = await startApi(providers.urls));
    });
    beforeEach(async () => {
        await prisma.$executeRaw`TRUNCATE "Event", "BeltMinute", "User", "TypePrice" RESTART IDENTITY CASCADE`;
    });
    afterAll(async () => {
        await app.close();
        await providers.stop();
    });

    let visitor = 0;
    const send = async <T>(method: string, path: string, body?: unknown, tokens?: AuthTokens) => {
        const response = await fetch(`${api}/${path}`, {
            method,
            headers: {
                'Content-Type': 'application/json',
                // Every request comes from an address of its own, so the limits stay out of the way.
                [CLIENT_IP_HEADER]: `auth-test-${visitor++}`,
                [SERVER_SECRET_HEADER]: testEnv.SERVER_SECRET,
                'Idempotency-Key': randomUUID(),
                ...(tokens && { Authorization: `Bearer ${tokens.accessToken}` }),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        const json = JSON.parse(text) as { data: T; code?: string };
        return { status: response.status, data: json.data, code: json.code, text };
    };
    const addGuest = async () => (await send<AuthTokens>('POST', 'auth/guest', { openedAt: Date.now() })).data;
    const signIn = (request: OauthRequest) => send<AuthTokens>('POST', 'auth/oauth', request);
    const upgradeTokenOf = async (tokens: AuthTokens) =>
        (await send<UpgradeToken>('POST', 'auth/upgrade-token', undefined, tokens)).data.upgradeToken;
    /** What the player does: leaves for the provider and comes back. */
    const connect = async (tokens: AuthTokens, request: OauthRequest) =>
        signIn({ ...request, upgradeToken: await upgradeTokenOf(tokens) });
    const google = async (sub: string): Promise<OauthRequest> => ({ provider: 'google', token: await providers.googleToken(sub) });
    const telegram = async (id: number): Promise<OauthRequest> => ({ provider: 'telegram', token: await providers.telegramToken(id) });
    const github = (id: number): OauthRequest => ({ provider: 'github', token: providers.githubToken(id) });
    const me = async (tokens: AuthTokens) => (await send<Me>('GET', 'me', undefined, tokens)).data;
    const earn = (tokens: AuthTokens) => send('POST', 'factory/sales', { via: 'truck', stacks: 'best' }, tokens);
    const moneyOf = async (tokens: AuthTokens) =>
        (await send<FactoryView>('GET', 'factory', undefined, tokens)).data.factory.moneyCents;

    test('somebody new gets an account with a starter factory, and finds it again', async () => {
        for (const request of [await google('g1'), await telegram(5), github(7)]) {
            const first = await signIn(request);
            expect(first.status).toBe(200);
            await earn(first.data);
            const again = await signIn(request.provider === 'github' ? github(7) : request);
            expect(again.data.userId).toBe(first.data.userId);
            expect(await moneyOf(again.data)).toBe(4200);
            expect(await me(again.data)).toMatchObject({ isGuest: false, identities: [{ provider: request.provider }] });
        }
        expect(await prisma.user.count()).toBe(3);
    });

    test('a token made for another app, signed by somebody else or too old is refused', async () => {
        const bad: OauthRequest[] = [
            { provider: 'google', token: await providers.googleToken('g1', { audience: 'another-app' }) },
            { provider: 'google', token: await providers.googleToken('g1', { issuer: 'https://evil.example' }) },
            { provider: 'google', token: await providers.googleToken('g1', { expiresIn: '-5m' }) },
            { provider: 'google', token: await providers.forgedGoogleToken('g1') },
            { provider: 'google', token: await providers.telegramToken(5) },
            { provider: 'telegram', token: await providers.telegramToken(5, { audience: '888' }) },
            { provider: 'telegram', token: await providers.googleToken('g1', { audience: '777' }) },
            { provider: 'github', token: 'gho_of_another_app' },
            { provider: 'google', token: 'not a token' },
        ];
        for (const request of bad) {
            const { status, code, text } = await signIn(request);
            expect([status, code]).toEqual([401, 'SIGN_IN_FAILED']);
            expect(text).not.toContain(request.token);
        }
        expect(await prisma.user.count()).toBe(0);
    });

    test('a guest keeps the factory after signing in', async () => {
        const guest = await addGuest();
        await earn(guest);
        const { data } = await connect(guest, await google('g1'));
        expect(data.userId).toBe(guest.userId);
        expect(await moneyOf(data)).toBe(4200);
        expect(await me(data)).toMatchObject({ isGuest: false, identities: [{ provider: 'google', canMessage: false }] });
        expect(await prisma.user.count()).toBe(1);
    });

    test('an identity with a factory opens that factory, and the guest is kept for 7 days', async () => {
        const saved = (await signIn(await google('g1'))).data;
        await earn(saved);
        const guest = await addGuest();
        const { data } = await connect(guest, await google('g1'));
        expect(data.userId).toBe(saved.userId);
        expect(await moneyOf(data)).toBe(4200);
        const left = await prisma.user.findUniqueOrThrow({ where: { id: guest.userId } });
        expect(left.isGuest).toBe(true);
        expect((left.deleteAfter!.getTime() - Date.now()) / 86_400_000).toBeCloseTo(7, 2);
        expect((await prisma.user.findUniqueOrThrow({ where: { id: saved.userId } })).deleteAfter).toBeNull();
    });

    test('an account connects more providers, but not one that belongs to somebody else', async () => {
        const first = (await signIn(await google('g1'))).data;
        const second = (await signIn(github(7))).data;
        expect((await connect(first, await telegram(5))).data.userId).toBe(first.userId);
        expect((await me(first)).identities).toMatchObject([
            { provider: 'google' },
            { provider: 'telegram', canMessage: true },
        ]);

        const taken = await connect(first, github(7));
        expect([taken.status, taken.code]).toEqual([409, 'IDENTITY_TAKEN']);
        const another = await connect(first, await google('g2'));
        expect([another.status, another.code]).toEqual([409, 'ALREADY_CONNECTED']);
        expect((await me(second)).identities).toHaveLength(1);
        expect(await prisma.identity.count()).toBe(3);
    });

    test('the same email never merges two accounts', async () => {
        const token = (sub: string) => providers.googleToken(sub, { email: 'same@mail.example' });
        const first = await signIn({ provider: 'google', token: await token('g1') });
        const second = await signIn({ provider: 'google', token: await token('g2') });
        expect(first.data.userId).not.toBe(second.data.userId);
    });

    test('the upgrade token works once, for 10 minutes, and only the newest one', async () => {
        const guest = await addGuest();
        const old = await upgradeTokenOf(guest);
        const token = await upgradeTokenOf(guest);
        const use = async (upgradeToken: string) => (await signIn({ ...(await google('g1')), upgradeToken })).code;
        expect(await use(old)).toBe('SIGN_IN_EXPIRED');
        expect(await use(token)).toBeUndefined();
        expect(await use(token)).toBe('SIGN_IN_EXPIRED');

        const late = await upgradeTokenOf(guest);
        await prisma.upgradeToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });
        expect(await use(late)).toBe('SIGN_IN_EXPIRED');
        expect((await prisma.upgradeToken.findMany()).every(({ tokenHash }) => tokenHash !== late)).toBe(true);
    });

    test('two parallel first sign-ins make one account', async () => {
        const request = await google('g1');
        const answers = await Promise.all([signIn(request), signIn(request), signIn(request)]);
        expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
        expect(new Set(answers.map(({ data }) => data.userId)).size).toBe(1);
        expect(await prisma.user.count()).toBe(1);
    });

    test('the last way to sign in can not be disconnected, not even by two requests at once', async () => {
        const account = (await signIn(await google('g1'))).data;
        await connect(account, await telegram(5));
        const { identities } = await me(account);
        const answers = await Promise.all(identities.map(({ id }) => send('DELETE', `me/identities/${id}`, undefined, account)));
        expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect(answers.find(({ status }) => status === 409)!.code).toBe('LAST_SIGN_IN_METHOD');
        expect((await me(account)).identities).toHaveLength(1);

        const other = (await signIn(github(7))).data;
        const [mine] = (await me(account)).identities;
        expect((await send('DELETE', `me/identities/${mine!.id}`, undefined, other)).status).toBe(404);
    });

    test('language and time zone are saved, wrong ones are refused', async () => {
        const account = (await signIn(await google('g1'))).data;
        expect(await me(account)).toMatchObject({ locale: null, timezone: null });
        await send('PATCH', 'me', { timezone: 'Europe/Prague' }, account);
        await send('PATCH', 'me', { locale: 'uk' }, account);
        expect(await me(account)).toMatchObject({ locale: 'uk', timezone: 'Europe/Prague' });
        for (const wrong of [{ timezone: 'Moon/Base' }, { locale: 'xx' }]) {
            expect((await send('PATCH', 'me', wrong, account)).code).toBe('VALIDATION_FAILED');
        }
    });

    test('signing out everywhere ends every session at once', async () => {
        const [here, there] = [(await signIn(await google('g1'))).data, (await signIn(await google('g1'))).data];
        expect((await send('POST', 'auth/logout-all', undefined, here)).status).toBe(200);
        for (const { accessToken, refreshToken } of [here, there]) {
            expect((await send('GET', 'factory', undefined, { ...here, accessToken })).status).toBe(401);
            expect((await send('POST', 'auth/refresh', { refreshToken })).status).toBe(401);
        }
        expect((await signIn(await google('g1'))).data.userId).toBe(here.userId);
    });

    test('deleting removes the account with everything in it', async () => {
        const account = (await signIn(await google('g1'))).data;
        await earn(account);
        expect((await send('DELETE', 'me', undefined, account)).status).toBe(200);
        const left = await Promise.all([prisma.user.count(), prisma.identity.count(), prisma.factory.count(), prisma.actionLog.count()]);
        expect(left).toEqual([0, 0, 0, 0]);
        expect((await send('GET', 'me', undefined, account)).status).toBe(401);
        expect((await signIn(await google('g1'))).data.userId).not.toBe(account.userId);
    });

    test('sign-in from one address is limited', async () => {
        const attempts = Array.from({ length: 25 }, () =>
            fetch(`${api}/auth/oauth`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    [CLIENT_IP_HEADER]: 'the-same-address',
                    [SERVER_SECRET_HEADER]: testEnv.SERVER_SECRET,
                },
                body: JSON.stringify({ provider: 'google', token: 'guess' }),
            }),
        );
        const statuses = (await Promise.all(attempts)).map(({ status }) => status);
        expect(statuses.filter((status) => status === 429)).toHaveLength(5);
    });
});
