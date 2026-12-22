'use server';

import { guestRequestSchema, signInProviderSchema, upgradeTokenSchema, type ErrorCode } from '@my-app/types';
import { cookies, headers } from 'next/headers';
import { z } from 'zod';
import { askApi, auth, codeOf, signIn, visitorHeaders } from './auth';
import { STARTED_COOKIE, type Started } from './started-cookie';

const requestSchema = z.object({
    provider: signInProviderSchema,
    /** For a visitor without a session: when the page was opened. */
    openedAt: guestRequestSchema.shape.openedAt.nullable(),
});

/**
 * Remembers who is leaving, so the same player comes back from the provider,
 * and answers with the address of the provider.
 */
export const startSignIn = async (request: z.input<typeof requestSchema>): Promise<{ url: string } | { error: ErrorCode }> => {
    const parsed = requestSchema.safeParse(request);
    if (!parsed.success) return { error: 'VALIDATION_FAILED' };
    const { provider, openedAt } = parsed.data;
    try {
        const session = await auth();
        const visitor = await headers();
        const started: Started = session
            ? upgradeTokenSchema.parse(
                  await askApi('/auth/upgrade-token', {}, {
                      ...visitorHeaders(visitor),
                      Authorization: `Bearer ${session.accessToken}`,
                  }),
              )
            : { openedAt: openedAt ?? undefined };
        const { name, ...options } = STARTED_COOKIE;
        const secure = visitor.get('x-forwarded-proto') === 'https';
        (await cookies()).set(name, JSON.stringify(started), { ...options, secure });
        return { url: (await signIn(provider, { redirect: false, redirectTo: '/' })) as string };
    } catch (error) {
        return { error: codeOf(error) };
    }
};
