import { Module } from '@nestjs/common';
import { LimitsModule } from '../../common/limits';
import { AuthModule } from '../auth/auth.module';
import { MuseumController, PublicMuseumController } from './museum.controller';
import { MuseumService } from './museum.service';

@Module({
    imports: [AuthModule, LimitsModule],
    controllers: [MuseumController, PublicMuseumController],
    providers: [MuseumService],
})
export class MuseumModule {}
