import { Controller, Get, Header } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Prices } from '@my-app/types';
import { PricesDto } from './dto/prices.dto';
import { PricesService } from './prices.service';

@ApiTags('prices')
@Controller('prices')
export class PricesController {
    constructor(private readonly prices: PricesService) {}

    @Get()
    @Header('Cache-Control', 'public, max-age=60')
    @ApiOkResponse({ type: PricesDto })
    async getPrices(): Promise<Prices> {
        return { multipliers: await this.prices.getMultipliers() };
    }
}
