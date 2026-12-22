import { Module } from '@nestjs/common';
import { BeltHistory } from '@my-app/database';
import { LimitsModule } from '../../common/limits';
import { AuthModule } from '../auth/auth.module';
import { PricesModule } from '../prices/prices.module';
import { FactoryController } from './factory.controller';
import { FactoryService } from './factory.service';

@Module({
    imports: [AuthModule, PricesModule, LimitsModule],
    controllers: [FactoryController],
    providers: [FactoryService, BeltHistory],
})
export class FactoryModule {}
