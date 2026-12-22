import { Inject, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { githubTokenCheckSchema, googleClaimsSchema, telegramClaimsSchema, type SignInProvider } from '@my-app/types';
import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import { apiError } from '../../common/api-error';
import { ENV, type Env } from '../../config/env';

export const PROVIDER_URLS = Symbol('PROVIDER_URLS');
export const providerUrls = {
    googleKeys: 'https://www.googleapis.com/oauth2/v3/certs',
    telegramKeys: 'https://oauth.telegram.org/.well-known/jwks.json',
    github: 'https://api.github.com',
};

const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const TELEGRAM_ISSUER = 'https://oauth.telegram.org';
const TIMEOUT_MS = 10_000;
const CLOCK_TOLERANCE_SECONDS = 30;

/** Who the provider says the player is. */
export interface ProvenIdentity {
    provider: SignInProvider;
    providerUserId: string;
    telegramId: string | null;
}

type Keys = ReturnType<typeof createRemoteJWKSet>;

const refused = () => new UnauthorizedException(apiError('SIGN_IN_FAILED', 'The provider token is not valid'));
const unavailable = (why: string) => new ServiceUnavailableException(apiError('SIGN_IN_UNAVAILABLE', why));
/** The provider did not give its keys. The token itself may be fine. */
const isOutage = (error: unknown) =>
    !(error instanceof errors.JOSEError) || error instanceof errors.JWKSTimeout || error.code === 'ERR_JOSE_GENERIC';

/** Asks the provider whether a token is real and was made for our app (docs/spec.md §11). */
@Injectable()
export class ProviderTokens {
    private readonly googleKeys: Keys;
    private readonly telegramKeys: Keys;

    constructor(
        @Inject(ENV) private readonly env: Env,
        @Inject(PROVIDER_URLS) private readonly urls: typeof providerUrls,
    ) {
        this.googleKeys = createRemoteJWKSet(new URL(urls.googleKeys), { timeoutDuration: TIMEOUT_MS });
        this.telegramKeys = createRemoteJWKSet(new URL(urls.telegramKeys), { timeoutDuration: TIMEOUT_MS });
    }

    async verify(provider: SignInProvider, token: string): Promise<ProvenIdentity> {
        switch (provider) {
            case 'google': {
                const claims = await this.readIdToken(token, this.googleKeys, GOOGLE_ISSUERS, this.env.GOOGLE_CLIENT_ID);
                const google = googleClaimsSchema.safeParse(claims);
                if (!google.success) throw refused();
                return { provider, providerUserId: google.data.sub, telegramId: null };
            }
            case 'telegram': {
                const { TELEGRAM_CLIENT_ID } = this.env;
                const claims = await this.readIdToken(token, this.telegramKeys, [TELEGRAM_ISSUER], TELEGRAM_CLIENT_ID);
                const telegram = telegramClaimsSchema.safeParse(claims);
                if (!telegram.success) throw refused();
                return { provider, providerUserId: telegram.data.sub, telegramId: telegram.data.id };
            }
            case 'github':
                return { provider, providerUserId: await this.checkGithub(token), telegramId: null };
        }
    }

    private async readIdToken(token: string, keys: Keys, issuer: string[], audience: string | undefined) {
        if (!audience) throw unavailable('This provider is not set up');
        try {
            const { payload } = await jwtVerify(token, keys, {
                issuer,
                audience,
                algorithms: ['RS256', 'ES256'],
                requiredClaims: ['exp', 'sub'],
                clockTolerance: CLOCK_TOLERANCE_SECONDS,
            });
            return payload;
        } catch (error) {
            throw isOutage(error) ? unavailable('The provider does not answer') : refused();
        }
    }

    /** GitHub answers 404 when the token belongs to another app. */
    private async checkGithub(token: string): Promise<string> {
        const { GITHUB_CLIENT_ID: id, GITHUB_CLIENT_SECRET: secret } = this.env;
        if (!id || !secret) throw unavailable('This provider is not set up');
        const response = await fetch(`${this.urls.github}/applications/${id}/token`, {
            method: 'POST',
            headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
                'Content-Type': 'application/json',
                'User-Agent': 'breaking-belt',
            },
            body: JSON.stringify({ access_token: token }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        }).catch(() => null);
        if (response && [404, 422].includes(response.status)) throw refused();
        const body: unknown = response?.ok ? await response.json().catch(() => null) : null;
        const check = githubTokenCheckSchema.safeParse(body);
        if (!check.success) throw unavailable('GitHub does not answer');
        return String(check.data.user.id);
    }
}
