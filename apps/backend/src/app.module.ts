import { DynamicModule, Module } from '@nestjs/common';
import { LimitsModule } from './common/limits';
import type { Env } from './config/env';
import { EnvModule } from './config/env.module';
import { AuthModule } from './modules/auth/auth.module';
import { BeltModule } from './modules/belt/belt.module';
import { EventsModule } from './modules/events/events.module';
import { FactoryModule } from './modules/factory/factory.module';
import { HealthModule } from './modules/health/health.module';
import { MeModule } from './modules/me/me.module';
import { MuseumModule } from './modules/museum/museum.module';
import { PricesModule } from './modules/prices/prices.module';
import { PrismaModule } from './modules/prisma/prisma.module';

@Module({})
export class AppModule {
    static forRoot(env: Env): DynamicModule {
        return {
            module: AppModule,
            imports: [
                EnvModule.forRoot(env),
                PrismaModule,
                LimitsModule,
                BeltModule,
                EventsModule,
                HealthModule,
                PricesModule,
                AuthModule,
                MeModule,
                FactoryModule,
                MuseumModule,
            ],
        };
    }
}
