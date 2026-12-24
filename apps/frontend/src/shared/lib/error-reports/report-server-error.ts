import { captureException, flush, init } from 'hubsnag/node';
import { env } from '@/shared/config/env';
import { siteReportOptions } from './options';

const options = siteReportOptions('site server', [
    env.AUTH_SECRET,
    env.SERVER_SECRET,
    env.GOOGLE_CLIENT_SECRET,
    env.GITHUB_CLIENT_SECRET,
    env.TELEGRAM_CLIENT_SECRET,
]);
// Vercel looks after the process itself, so crashes are left to it.
if (options) init({ ...options, captureGlobalErrors: false });

/** Wait for it: Vercel can freeze the server right after the answer. */
export const reportServerError = async (error: unknown, data: Record<string, unknown>): Promise<void> => {
    captureException(error, data);
    await flush(2000);
};
