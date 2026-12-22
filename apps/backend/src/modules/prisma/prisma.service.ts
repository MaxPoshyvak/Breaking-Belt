import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@my-app/database';
import { PrismaPg } from '@prisma/adapter-pg';
import { ENV, type Env } from '../../config/env';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
    constructor(@Inject(ENV) env: Env) {
        super({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 10 }) });
    }

    async onModuleDestroy() {
        await this.$disconnect();
    }
}
