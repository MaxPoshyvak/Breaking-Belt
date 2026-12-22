import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose';

const GOOGLE = 'https://accounts.google.com';
const TELEGRAM = 'https://oauth.telegram.org';

/** Google, Telegram and GitHub on this computer. They sign real tokens with keys of their own. */
export const startFakeProviders = async () => {
    const google = await generateKeyPair('RS256');
    const telegram = await generateKeyPair('RS256');
    const keysOf = async (pair: typeof google) => ({
        keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'one', alg: 'RS256', use: 'sig' }],
    });
    const answers: Record<string, unknown> = { '/google': await keysOf(google), '/telegram': await keysOf(telegram) };
    const githubUsers = new Map<string, number>();

    const server = Bun.serve({
        port: 0,
        fetch: async (request) => {
            const { pathname } = new URL(request.url);
            if (pathname !== '/applications/our-github/token') return Response.json(answers[pathname] ?? {});
            if (request.headers.get('authorization') !== `Basic ${btoa('our-github:github-secret')}`) {
                return new Response(null, { status: 401 });
            }
            const { access_token: token } = (await request.json()) as { access_token: string };
            const id = githubUsers.get(token);
            return id ? Response.json({ id: 1, user: { id, login: 'somebody' } }) : new Response('{}', { status: 404 });
        },
    });
    const sign = (claims: JWTPayload, issuer: string, audience: string, pair: typeof google, expiresIn = '1h') =>
        new SignJWT(claims)
            .setProtectedHeader({ alg: 'RS256', kid: 'one' })
            .setIssuer(issuer)
            .setAudience(audience)
            .setIssuedAt()
            .setExpirationTime(expiresIn)
            .sign(pair.privateKey);

    return {
        urls: {
            googleKeys: `${server.url}google`,
            telegramKeys: `${server.url}telegram`,
            github: server.url.href.slice(0, -1),
        },
        googleToken: (sub: string, { audience = 'our-google', issuer = GOOGLE, expiresIn = '1h', email = 'a@b.example' } = {}) =>
            sign({ sub, email, email_verified: true }, issuer, audience, google, expiresIn),
        telegramToken: (id: number, { audience = '777' } = {}) =>
            sign({ sub: `tg-${id}`, id, name: 'Somebody' }, TELEGRAM, audience, telegram),
        /** Signed by Telegram, but says it is from Google. */
        forgedGoogleToken: (sub: string) => sign({ sub }, GOOGLE, 'our-google', telegram),
        githubToken: (id: number) => {
            const token = `gho_${id}_${githubUsers.size}`;
            githubUsers.set(token, id);
            return token;
        },
        stop: () => server.stop(true),
    };
};
