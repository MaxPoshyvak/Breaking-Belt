import { z } from 'zod';

/** The parts of the provider answers that we use. Names, emails and pictures are left out on purpose. */
export const googleClaimsSchema = z.object({ sub: z.string().min(1).max(255) });

export const telegramClaimsSchema = z.object({
    sub: z.string().min(1).max(255),
    /** Id of the user in Telegram, which is also the chat of the bot with them. */
    id: z.union([z.number().int().positive(), z.string().regex(/^\d{1,20}$/)]).transform(String),
});

/** GitHub: `POST /applications/{client_id}/token` */
export const githubTokenCheckSchema = z.object({ user: z.object({ id: z.number().int().positive() }) });
