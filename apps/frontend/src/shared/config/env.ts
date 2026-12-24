import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

export const env = createEnv({
    /** Never sent to the browser. */
    server: {
        AUTH_SECRET: z.string().min(32),
        /** The same as in the backend. */
        SERVER_SECRET: z.string().min(32),
        /** Sign-in, see docs/deploy.md. A provider without both lines is off. */
        GOOGLE_CLIENT_ID: z.string().optional(),
        GOOGLE_CLIENT_SECRET: z.string().optional(),
        GITHUB_CLIENT_ID: z.string().optional(),
        GITHUB_CLIENT_SECRET: z.string().optional(),
        TELEGRAM_CLIENT_ID: z.string().optional(),
        TELEGRAM_CLIENT_SECRET: z.string().optional(),
        /** The main address of the site without `https://`. Vercel sets it by itself. */
        VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
    },
    client: {
        NEXT_PUBLIC_API_URL: z.url({ protocol: /^https?$/ }),
        /** Errors go to Project Hub, see docs/deploy.md. The key can only send. Without it nothing is sent. */
        NEXT_PUBLIC_PROJECT_HUB_API_KEY: z.string().optional(),
    },
    experimental__runtimeEnv: {
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
        NEXT_PUBLIC_PROJECT_HUB_API_KEY: process.env.NEXT_PUBLIC_PROJECT_HUB_API_KEY,
    },
    emptyStringAsUndefined: true,
});
