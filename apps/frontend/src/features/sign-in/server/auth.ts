import {
    authTokensSchema,
    CLIENT_IP_HEADER,
    errorResponseSchema,
    guestRequestSchema,
    SERVER_SECRET_HEADER,
    type AuthTokens,
    type SuccessResponse,
} from '@my-app/types';
import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { env } from '@/shared/config/env';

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
    constructor(readonly code: string) {
        super();
    }
}

/** Asks the API in the name of a visitor. Throws an error with a code the browser can translate. */
const requestTokens = async (path: string, body: unknown, headers: Record<string, string> = {}): Promise<AuthTokens> => {
    const response = await fetch(`${env.NEXT_PUBLIC_API_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        cache: 'no-store',
    }).catch(() => null);
    if (!response) throw new ApiSignInError('NETWORK_ERROR');
    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new ApiSignInError(errorResponseSchema.safeParse(json).data?.code ?? 'INTERNAL_ERROR');
    return authTokensSchema.parse((json as SuccessResponse<unknown>).data);
};

/**
 * Tokens follow ARCHITECTURE.md §5: both live in the encrypted server-side cookie,
 * the browser sees only the short-lived access token.
 */
export const { handlers } = NextAuth({
    secret: env.AUTH_SECRET,
    trustHost: true,
    session: { strategy: 'jwt', maxAge: SESSION_SECONDS },
    // Expected refusals already reach the player as a code.
    logger: { error: (error) => (error instanceof CredentialsSignin ? undefined : console.error(error.name)) },
    providers: [
        Credentials({
            id: 'guest',
            credentials: { openedAt: {} },
            authorize: async (credentials, request) => {
                const guest = guestRequestSchema.safeParse(credentials);
                if (!guest.success) throw new ApiSignInError('VALIDATION_FAILED');
                const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
                const tokens = await requestTokens('/auth/guest', guest.data, {
                    [CLIENT_IP_HEADER]: ip,
                    [SERVER_SECRET_HEADER]: env.SERVER_SECRET,
                });
                return { id: tokens.userId, tokens };
            },
        }),
    ],
    callbacks: {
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
