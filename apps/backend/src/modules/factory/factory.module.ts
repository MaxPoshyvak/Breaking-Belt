import { Module } from '@nestjs/common';
import { LimitsModule } from '../../common/limits';
import { AuthModule } from '../auth/auth.module';
import { PricesModule } from '../prices/prices.module';
import { BeltHistory } from './belt-history';
import { FactoryController } from './factory.controller';
import { FactoryService } from './factory.service';

@Module({
    imports: [AuthModule, PricesModule, LimitsModule],
    controllers: [FactoryController],
    providers: [FactoryService, BeltHistory],
})
export class FactoryModule {}
