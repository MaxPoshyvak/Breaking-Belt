import { z } from 'zod';
import { signInProviderSchema } from './auth';

export const localeSchema = z.enum(['en', 'uk']);

const isTimeZone = (value: string): boolean => {
    try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
    } catch {
        return false;
    }
};
/** IANA name, such as Europe/Prague. */
export const timezoneSchema = z.string().min(1).max(64).refine(isTimeZone, 'Not a time zone');

/** `GET /me`. We keep no name and no email, so there is nothing more to show. */
export const meSchema = z.object({
    isGuest: z.boolean(),
    locale: localeSchema.nullable(),
    timezone: z.string().nullable(),
    identities: z.array(
        z.object({
            id: z.uuid(),
            provider: signInProviderSchema,
            /** Telegram only: false after the bot was blocked. */
            canMessage: z.boolean(),
        }),
    ),
});
export type Me = z.infer<typeof meSchema>;

/** `PATCH /me` */
export const updateMeRequestSchema = z.object({
    locale: localeSchema.optional(),
    timezone: timezoneSchema.optional(),
});
export type UpdateMeRequest = z.infer<typeof updateMeRequestSchema>;

export const identityIdParamSchema = z.object({ id: z.uuid() });
