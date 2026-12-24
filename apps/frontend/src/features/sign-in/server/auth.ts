import {
    authTokensSchema,
    CLIENT_IP_HEADER,
    errorResponseSchema,
    guestRequestSchema,
    SERVER_SECRET_HEADER,
    type AuthTokens,
    type ErrorCode,
    type SuccessResponse,
} from '@my-app/types';
import NextAuth, { AuthError, CredentialsSignin, type Account } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { env } from '@/shared/config/env';
import { reportServerError } from '@/shared/lib/error-reports/report-server-error';
import { oauthProviders } from './oauth-providers';
import { readStarted, STARTED_COOKIE } from './started-cookie';

declare module 'next-auth' {
    interface User {
        tokens?: AuthTokens;
    }
    interface Session {
        accessToken: string;
    }
}

const SESSION_SECONDS = 30 * 24 * 60 * 60;
/** Renewed a little early, so a token never dies on its way to the API. */
const EARLY_MS = 60_000;

class ApiSignInError extends CredentialsSignin {
    constructor(readonly code: ErrorCode) {
        super();
    }
}

/** The API limits visitors by address, so it has to know who is behind this server. */
export const visitorHeaders = (headers: Headers): Record<string, string> => ({
    [CLIENT_IP_HEADER]: headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local',
    [SERVER_SECRET_HEADER]: env.SERVER_SECRET,
});

/** Asks the API in the name of a visitor. Throws an error with a code the browser can translate. */
export const askApi = async (path: string, body: unknown, headers: Record<string, string> = {}): Promise<unknown> => {
    const response = await fetch(`${env.NEXT_PUBLIC_API_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        cache: 'no-store',
    }).catch(() => null);
    if (!response) throw new ApiSignInError('NETWORK_ERROR');
    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new ApiSignInError(errorResponseSchema.safeParse(json).data?.code ?? 'INTERNAL_ERROR');
    return (json as SuccessResponse<unknown>).data;
};

const requestTokens = async (...request: Parameters<typeof askApi>): Promise<AuthTokens> =>
    authTokensSchema.parse(await askApi(...request));

export const codeOf = (error: unknown): ErrorCode => (error instanceof ApiSignInError ? error.code : 'INTERNAL_ERROR');

/** Gives the proof of the provider to our API. The API checks it itself and answers with our own tokens. */
const enterWith = async (account: Account): Promise<AuthTokens> => {
    const jar = await cookies();
    const started = readStarted(jar.get(STARTED_COOKIE.name)?.value);
    // The token inside works only once.
    jar.delete({ name: STARTED_COOKIE.name, path: STARTED_COOKIE.path });
    // Without it this browser has not started any sign-in in the last minutes.
    if (!started) throw new ApiSignInError('SIGN_IN_EXPIRED');
    return requestTokens(
        '/auth/oauth',
        { ...started, provider: account.provider, token: account.id_token ?? account.access_token },
        visitorHeaders(await headers()),
    );
};

const logError = (error: Error) => {
    // Expected refusals already reach the player as a code.
    if (error instanceof CredentialsSignin) return;
    console.error(error.name);
    // The provider did not accept our keys or answered nonsense. Other errors come from what a visitor does.
    // Only the name goes out: the rest can hold what the provider has sent.
    if (!(error instanceof AuthError) || error.type !== 'CallbackRouteError') return;
    const problem = { name: error.type, message: 'Signing in through a provider does not work' };
    after(() => reportServerError(problem, {}));
};

/**
 * Tokens follow ARCHITECTURE.md §5: both live in the encrypted server-side cookie,
 * the browser sees only the short-lived access token.
 */
export const { handlers, auth, signIn } = NextAuth({
    secret: env.AUTH_SECRET,
    trustHost: true,
    session: { strategy: 'jwt', maxAge: SESSION_SECONDS },
    logger: { error: logError },
    pages: { signIn: '/', error: '/' },
    providers: [
        ...oauthProviders,
        Credentials({
            id: 'guest',
            credentials: { openedAt: {} },
            authorize: async (credentials, request) => {
                const guest = guestRequestSchema.safeParse(credentials);
                if (!guest.success) throw new ApiSignInError('VALIDATION_FAILED');
                const tokens = await requestTokens('/auth/guest', guest.data, visitorHeaders(request.headers));
                return { id: tokens.userId, tokens };
            },
        }),
    ],
    callbacks: {
        signIn: async ({ user, account }) => {
            if (!account || account.type === 'credentials') return true;
            try {
                user.tokens = await enterWith(account);
                return true;
            } catch (error) {
                // The page explains the code. The old session stays as it was.
                return `/?error=${codeOf(error)}`;
            }
        },
        jwt: async ({ token, user }) => {
            if (user?.tokens) return { sub: user.tokens.userId, tokens: user.tokens };
            const tokens = authTokensSchema.safeParse(token.tokens);
            if (!tokens.success) return null;
            if (Date.now() < tokens.data.accessExpiresAt - EARLY_MS) return token;
            try {
                return { ...token, tokens: await requestTokens('/auth/refresh', { refreshToken: tokens.data.refreshToken }) };
            } catch (error) {
                // The session is over only when the API says so. A short break must not cost the player the factory.
                return error instanceof ApiSignInError && error.code === 'UNAUTHORIZED' ? null : token;
            }
        },
        session: ({ session, token }) => ({
            expires: session.expires,
            accessToken: authTokensSchema.parse(token.tokens).accessToken,
        }),
    },
});
