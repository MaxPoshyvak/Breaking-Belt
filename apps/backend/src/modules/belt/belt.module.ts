import { Module } from '@nestjs/common';
import { BeltFeed } from './belt-feed';
import { BeltController } from './belt.controller';
import { BeltService } from './belt.service';

@Module({
    controllers: [BeltController],
    providers: [BeltFeed, BeltService],
    exports: [BeltFeed],
})
export class BeltModule {}
