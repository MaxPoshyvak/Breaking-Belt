import { oauthRequestSchema } from '@my-app/types';
import type { z } from 'zod';

/** What the browser keeps while the player is on the page of a provider. Scripts can not read it. */
const startedSchema = oauthRequestSchema.pick({ upgradeToken: true, openedAt: true });
export type Started = z.infer<typeof startedSchema>;

export const STARTED_COOKIE = {
    name: 'sign-in',
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 10 * 60,
} as const;

export const readStarted = (value: string | undefined): Started | null => {
    try {
        return startedSchema.safeParse(JSON.parse(value ?? '')).data ?? null;
    } catch {
        return null;
    }
};
