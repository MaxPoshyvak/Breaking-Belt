import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import type { Env } from '../src/config/env';
import { PrismaService } from '../src/modules/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

/** These tests need a real database and Redis. CI has both; locally set the two variables (tables are emptied!). */
export const databaseUrl = process.env.TEST_DATABASE_URL;
export const redisUrl = process.env.TEST_REDIS_URL;

export const testEnv: Env = {
    NODE_ENV: 'test',
    PORT: 0,
    DATABASE_URL: databaseUrl ?? '',
    REDIS_URL: redisUrl ?? '',
    JWT_SECRET: 'test-jwt-secret-that-is-long-enough',
    SERVER_SECRET: 'test-server-secret-that-is-long-enough',
    CORS_ORIGINS: ['https://game.example'],
};

export const startApi = async () => {
    const module = await Test.createTestingModule({ imports: [AppModule.forRoot(testEnv)] }).compile();
    const app = module.createNestApplication<NestExpressApplication>({ forceCloseConnections: true, logger: false });
    setupApp(app, testEnv);
    await app.listen(0);
    const url = `${await app.getUrl()}/api`.replace('[::1]', 'localhost');
    return { app, url, prisma: app.get(PrismaService) };
};
