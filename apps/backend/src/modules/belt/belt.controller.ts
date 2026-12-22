import { Controller, Get, Header, MessageEvent, Sse } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { RecentBelt } from '@my-app/types';
import { map, Observable } from 'rxjs';
import { BeltFeed } from './belt-feed';
import { BeltService } from './belt.service';
import { RecentBeltDto } from './dto/recent-belt.dto';

@ApiTags('belt')
@Controller('belt')
export class BeltController {
    constructor(
        private readonly feed: BeltFeed,
        private readonly belt: BeltService,
    ) {}

    /** One message per slot, empty slots too. */
    @Sse('stream')
    stream(): Observable<MessageEvent> {
        return this.feed.slots.pipe(map((slot) => ({ data: slot })));
    }

    @Get('recent')
    @Header('Cache-Control', 'no-store')
    @ApiOkResponse({ type: RecentBeltDto })
    getRecent(): Promise<RecentBelt> {
        return this.belt.getRecent(Date.now());
    }
}
