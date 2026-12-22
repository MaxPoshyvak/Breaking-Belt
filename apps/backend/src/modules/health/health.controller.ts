import { Controller, Get, Header, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BELT_LEAD_MS } from '@my-app/engine';
import type { Health } from '@my-app/types';
import { apiError } from '../../common/api-error';
import { BeltFeed } from '../belt/belt-feed';

/** The worker reports every 2 seconds, so a minute of silence means the belt has stopped. */
const MAX_SILENCE_MS = 60_000;

/** An uptime monitor asks this and sends an alert when it gets an error. */
@ApiTags('health')
@Controller('health')
export class HealthController {
    constructor(private readonly feed: BeltFeed) {}

    @Get()
    @Header('Cache-Control', 'no-store')
    check(): Health {
        const { lastSlotAt } = this.feed;
        if (lastSlotAt === null || Date.now() + BELT_LEAD_MS - lastSlotAt > MAX_SILENCE_MS) {
            throw new ServiceUnavailableException(apiError('BELT_STOPPED', 'The belt has stopped'));
        }
        return { lastSlotAt };
    }
}
