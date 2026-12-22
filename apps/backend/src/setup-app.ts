import type { INestApplication } from '@nestjs/common';
import { ZodValidationPipe } from 'nestjs-zod';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { SuccessInterceptor } from './common/success.interceptor';
import type { Env } from './config/env';

/** Shared by `main.ts` and the tests, so both run the same app. */
export const setupApp = (app: INestApplication, env: Env): void => {
    app.setGlobalPrefix('api');
    app.enableCors({ origin: env.CORS_ORIGINS, credentials: true });
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new SuccessInterceptor());
    app.enableShutdownHooks();
};
