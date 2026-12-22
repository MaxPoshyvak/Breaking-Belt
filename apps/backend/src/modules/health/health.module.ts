import { Module } from '@nestjs/common';
import { BeltModule } from '../belt/belt.module';
import { HealthController } from './health.controller';

@Module({
    imports: [BeltModule],
    controllers: [HealthController],
})
export class HealthModule {}
