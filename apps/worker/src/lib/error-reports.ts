import { reportOptions } from '@my-app/error-reports';
import { captureException, init } from 'hubsnag/node';
import type { Env } from '../config/env';
import { errorText, log } from './log';

/** From here every crash is reported. Errors that we catch ourselves need `reportProblem`. */
export const startErrorReports = (env: Env): void => {
    // Mistakes made while writing the game are not news.
    if (env.NODE_ENV !== 'production') return;
    const options = reportOptions({
        key: env.PROJECT_HUB_API_KEY,
        url: env.PROJECT_HUB_URL,
        environment: `worker ${env.NODE_ENV}`,
        release: env.RELEASE,
        secrets: [env.DATABASE_URL, new URL(env.DATABASE_URL).password, env.TELEGRAM_BOT_TOKEN],
    });
    if (options) init(options);
};

/** Something of ours is broken: to the log, and to Max. */
export const reportProblem = (message: string, error: unknown, data: Record<string, unknown> = {}): void => {
    log.error(message, { ...data, error: errorText(error) });
    captureException(error, { ...data, during: message });
};
