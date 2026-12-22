import type { SignInProvider } from '@my-app/types';
import type { Provider } from 'next-auth/providers';
import GitHub from 'next-auth/providers/github';
import Google from 'next-auth/providers/google';
import { env } from '@/shared/config/env';

interface Keys {
    clientId: string;
    clientSecret: string;
}

/** We need only the id of the account. Name, email and picture are neither asked for nor kept. */
const createProvider: Record<SignInProvider, (keys: Keys) => Provider> = {
    google: (keys) =>
        Google({
            ...keys,
            checks: ['pkce', 'state'],
            authorization: { params: { scope: 'openid', prompt: 'select_account' } },
            profile: ({ sub }) => ({ id: sub }),
        }),
    github: (keys) =>
        GitHub({
            ...keys,
            checks: ['pkce', 'state'],
            authorization: { params: { scope: '' } },
            profile: ({ id }) => ({ id: String(id) }),
        }),
    // NextAuth refuses the discovery document of Telegram: it has no userinfo address, and NextAuth wants one.
    // It is never called, because everything is in the id_token.
    telegram: (keys) => ({
        ...keys,
        id: 'telegram',
        name: 'Telegram',
        type: 'oidc',
        issuer: 'https://oauth.telegram.org',
        // No `state`: the one of NextAuth is longer than Telegram accepts ("state too long").
        // PKCE ties the answer to the browser that started the sign-in just as well.
        checks: ['pkce'],
        // `telegram:bot_access` lets our bot write to the player.
        authorization: {
            url: 'https://oauth.telegram.org/auth',
            params: { scope: 'openid profile telegram:bot_access' },
        },
        token: 'https://oauth.telegram.org/token',
        userinfo: 'https://oauth.telegram.org/userinfo',
        profile: ({ sub }) => ({ id: String(sub) }),
    }),
};

const keys: Record<SignInProvider, Partial<Keys>> = {
    google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
    github: { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET },
    telegram: { clientId: env.TELEGRAM_CLIENT_ID, clientSecret: env.TELEGRAM_CLIENT_SECRET },
};

/** Only what has keys, so the game also starts without any. */
export const oauthProviders: Provider[] = (['google', 'github', 'telegram'] as const).flatMap((id) => {
    const { clientId, clientSecret } = keys[id];
    return clientId && clientSecret ? [createProvider[id]({ clientId, clientSecret })] : [];
});
