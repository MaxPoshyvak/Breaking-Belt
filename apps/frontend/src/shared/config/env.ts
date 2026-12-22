import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

export const env = createEnv({
    /** Never sent to the browser. */
    server: {
        AUTH_SECRET: z.string().min(32),
        /** The same as in the backend. */
        SERVER_SECRET: z.string().min(32),
    },
    client: {
        NEXT_PUBLIC_API_URL: z.url({ protocol: /^https?$/ }),
    },
    experimental__runtimeEnv: {
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    },
});
