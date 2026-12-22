import { Module } from '@nestjs/common';
import { LimitsModule } from '../../common/limits';
import { AuthModule } from '../auth/auth.module';
import { MeController } from './me.controller';
import { MeService } from './me.service';

@Module({
    imports: [AuthModule, LimitsModule],
    controllers: [MeController],
    providers: [MeService],
})
export class MeModule {}
