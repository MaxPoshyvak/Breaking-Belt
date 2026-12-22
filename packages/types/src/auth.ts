import { z } from 'zod';

/** `POST /auth/guest`. The boxes caught since `openedAt` are kept. */
export const guestRequestSchema = z.object({ openedAt: z.coerce.number().int().positive() });
export type GuestRequest = z.infer<typeof guestRequestSchema>;

export const signInProviderSchema = z.enum(['google', 'github', 'telegram']);
export type SignInProvider = z.infer<typeof signInProviderSchema>;
export const SIGN_IN_PROVIDERS = signInProviderSchema.options;

/** `POST /auth/upgrade-token`. Works once, for 10 minutes. */
export const upgradeTokenSchema = z.object({ upgradeToken: z.string().min(20).max(100) });
export type UpgradeToken = z.infer<typeof upgradeTokenSchema>;

/** `POST /auth/oauth` */
export const oauthRequestSchema = z.object({
    provider: signInProviderSchema,
    /** `id_token` of Google and Telegram, `access_token` of GitHub. */
    token: z.string().min(1).max(10_000),
    /** The player who has started the sign-in. Without it nobody was signed in. */
    upgradeToken: upgradeTokenSchema.shape.upgradeToken.optional(),
    /** For somebody new without a guest: when the page was opened. */
    openedAt: guestRequestSchema.shape.openedAt.optional(),
});
export type OauthRequest = z.infer<typeof oauthRequestSchema>;

export const refreshRequestSchema = z.object({ refreshToken: z.string().min(1).max(2000) });
export type RefreshRequest = z.infer<typeof refreshRequestSchema>;

export const authTokensSchema = z.object({
    userId: z.uuid(),
    accessToken: z.string().min(1),
    /** When the access token stops working, milliseconds since the epoch. */
    accessExpiresAt: z.number().int(),
    refreshToken: z.string().min(1),
});
export type AuthTokens = z.infer<typeof authTokensSchema>;

/** Contents of our own tokens. */
export const tokenPayloadSchema = z.object({
    sub: z.uuid(),
    kind: z.enum(['access', 'refresh']),
    /** `User.tokenVersion` at the time of signing. */
    version: z.number().int(),
});
export type TokenPayload = z.infer<typeof tokenPayloadSchema>;

/** The game server tells the API which visitor it speaks for. Trusted only together with the shared secret. */
export const CLIENT_IP_HEADER = 'x-client-ip';
export const SERVER_SECRET_HEADER = 'x-server-secret';
