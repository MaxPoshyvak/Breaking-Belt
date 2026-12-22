import { expect, test } from 'bun:test';

Object.assign(process.env, {
    AUTH_SECRET: 'x'.repeat(32),
    SERVER_SECRET: 'x'.repeat(32),
    NEXT_PUBLIC_API_URL: 'http://localhost:4000/api',
    GOOGLE_CLIENT_ID: 'id',
    GOOGLE_CLIENT_SECRET: 'secret',
    GITHUB_CLIENT_ID: 'id',
    GITHUB_CLIENT_SECRET: 'secret',
    TELEGRAM_CLIENT_ID: 'id',
    TELEGRAM_CLIENT_SECRET: 'secret',
});
const { oauthProviders } = await import('../src/features/sign-in/server/oauth-providers');

function checksOf(id: string): unknown {
    const provider = oauthProviders.find((item) => typeof item !== 'function' && item.id === id);
    if (!provider || typeof provider === 'function') throw new Error(`No provider ${id}`);
    // Google and GitHub keep what we pass to them in `options`.
    const options: object = provider.options ?? provider;
    return 'checks' in options ? options.checks : undefined;
}

test('every provider is protected by PKCE, and Telegram gets no state', () => {
    expect(checksOf('google')).toEqual(['pkce', 'state']);
    expect(checksOf('github')).toEqual(['pkce', 'state']);
    // Telegram answers "state too long" to the one NextAuth makes.
    expect(checksOf('telegram')).toEqual(['pkce']);
});
