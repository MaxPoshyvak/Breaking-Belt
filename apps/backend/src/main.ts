import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { AppModule } from './app.module';
import { startErrorReports } from './common/error-reports';
import { readEnv } from './config/env';
import { setupApp } from './setup-app';

const bootstrap = async () => {
    const env = readEnv();
    startErrorReports(env);
    // Server-sent events never end by themselves, so open connections are cut on shutdown.
    const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(env), { forceCloseConnections: true });
    setupApp(app, env);

    const config = new DocumentBuilder().setTitle('Breaking Belt API').setVersion('1.0').addBearerAuth().build();
    SwaggerModule.setup('api-docs', app, () => cleanupOpenApiDoc(SwaggerModule.createDocument(app, config)));

    await app.listen(env.PORT);
    new Logger('Main').log(`API on port ${env.PORT}, ${env.NODE_ENV}`);
};

void bootstrap();
