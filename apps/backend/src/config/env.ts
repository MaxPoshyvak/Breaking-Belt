import dotenv from 'dotenv';
import { z } from 'zod';

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Signs our own access and refresh tokens. */
    JWT_SECRET: z.string().min(32),
    /** Known only to this API and to the game server, which speaks for its visitors. */
    SERVER_SECRET: z.string().min(32),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    CORS_ORIGINS: z
        .string()
        .transform((value) => value.split(',').map((origin) => origin.trim().replace(/\/$/, '')))
        .pipe(z.array(z.url({ protocol: /^https?$/ })).min(1)),
});

export type Env = z.infer<typeof envSchema>;

export const ENV = Symbol('ENV');

export const readEnv = (): Env => {
    dotenv.config({ quiet: true });
    const result = envSchema.safeParse(process.env);
    if (result.success) return result.data;
    // Names and reasons only. The values may be secrets.
    console.error(`Wrong environment variables:\n${z.prettifyError(result.error)}`);
    process.exit(1);
};
