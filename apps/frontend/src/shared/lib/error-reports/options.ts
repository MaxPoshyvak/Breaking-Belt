import { reportOptions } from '@my-app/error-reports';
import { env } from '@/shared/config/env';

// Next.js puts these values into the code of the page, so their names must be written out in full.
const place = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV;
/** Mistakes made while writing the game are not news. */
const isLive = process.env.NODE_ENV === 'production';
const release = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7);

/** `part` tells errors of the page from errors of the server that builds it. */
export const siteReportOptions = (part: 'site' | 'site server', secrets: readonly (string | undefined)[] = []) =>
    reportOptions({ key: isLive ? env.NEXT_PUBLIC_PROJECT_HUB_API_KEY : undefined, environment: `${part} ${place}`, release, secrets });
