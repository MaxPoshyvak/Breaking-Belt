import { reportOptions } from '@my-app/error-reports';
import { init } from 'hubsnag/node';
import type { Env } from '../config/env';

/** From here every crash is reported. Errors that we catch ourselves need `captureException`. */
export const startErrorReports = (env: Env): void => {
    // Mistakes made while writing the game are not news.
    if (env.NODE_ENV !== 'production') return;
    const options = reportOptions({
        key: env.PROJECT_HUB_API_KEY,
        url: env.PROJECT_HUB_URL,
        environment: `api ${env.NODE_ENV}`,
        release: env.RELEASE,
        secrets: [env.DATABASE_URL, new URL(env.DATABASE_URL).password, env.JWT_SECRET, env.SERVER_SECRET, env.GITHUB_CLIENT_SECRET],
    });
    if (options) init(options);
};
