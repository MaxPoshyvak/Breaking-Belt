import { DynamicModule, Module } from '@nestjs/common';
import type { Env } from './config/env';
import { EnvModule } from './config/env.module';
import { BeltModule } from './modules/belt/belt.module';
import { EventsModule } from './modules/events/events.module';
import { HealthModule } from './modules/health/health.module';
import { PrismaModule } from './modules/prisma/prisma.module';

@Module({})
export class AppModule {
    static forRoot(env: Env): DynamicModule {
        return {
            module: AppModule,
            imports: [EnvModule.forRoot(env), PrismaModule, BeltModule, EventsModule, HealthModule],
        };
    }
}
