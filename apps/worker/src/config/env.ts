import { z } from 'zod';

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    PUBLIC_URL: z.url({ protocol: /^https?$/ }),
});

export type Env = z.infer<typeof envSchema>;

export const readEnv = (): Env => {
    const result = envSchema.safeParse(process.env);
    if (result.success) return result.data;
    // Names and reasons only. The values may be secrets.
    console.error(`Wrong environment variables:\n${z.prettifyError(result.error)}`);
    process.exit(1);
};
