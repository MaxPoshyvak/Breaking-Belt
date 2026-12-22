import { Controller, Get, Header, Param } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { EventCard } from '@my-app/types';
import { EventCardDto, EventIdParamDto } from './dto/event.dto';
import { EventsService } from './events.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
    constructor(private readonly events: EventsService) {}

    @Get(':id')
    @Header('Cache-Control', 'public, max-age=60')
    @ApiOkResponse({ type: EventCardDto })
    getById(@Param() { id }: EventIdParamDto): Promise<EventCard> {
        return this.events.getById(id);
    }
}
