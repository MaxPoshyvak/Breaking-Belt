import { z } from 'zod';

/** An empty line in `.env` means the same as no line. */
const optional = z.string().optional().transform((value) => value?.trim() || undefined);

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    PUBLIC_URL: z.url({ protocol: /^https?$/ }),
    /** Without it nobody gets messages, and everything else works. */
    TELEGRAM_BOT_TOKEN: optional,
    /** Errors go to Project Hub, see docs/deploy.md. Without the key nothing is sent. */
    PROJECT_HUB_API_KEY: optional,
    PROJECT_HUB_URL: optional.pipe(z.url({ protocol: /^https?$/ }).optional()),
    /** The version of this deploy. */
    RELEASE: optional,
});

export type Env = z.infer<typeof envSchema>;

export const readEnv = (): Env => {
    const result = envSchema.safeParse(process.env);
    if (result.success) return result.data;
    // Names and reasons only. The values may be secrets.
    console.error(`Wrong environment variables:\n${z.prettifyError(result.error)}`);
    process.exit(1);
};
