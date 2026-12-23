import { Body, Controller, Get, Header, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Museum, PublicMuseum } from '@my-app/types';
import { FACTORY_LIMIT, LimitGuard } from '../../common/limits';
import { AccessGuard, UserId } from '../auth/access.guard';
import { MuseumDto, MuseumKeyParamDto, PublicMuseumDto, ShareMuseumRequestDto } from './dto/museum.dto';
import { MuseumService } from './museum.service';

/** Hanging and taking down are changes of the factory, so they are in its controller. */
@ApiTags('museum')
@ApiBearerAuth()
@Controller('museum')
@UseGuards(AccessGuard, LimitGuard)
@Throttle(FACTORY_LIMIT)
export class MuseumController {
    constructor(private readonly museum: MuseumService) {}

    @Get()
    @Header('Cache-Control', 'no-store')
    @ApiOkResponse({ type: MuseumDto })
    get(@UserId() userId: string): Promise<Museum> {
        return this.museum.get(userId);
    }

    @Patch()
    @ApiOkResponse({ type: MuseumDto })
    share(@UserId() userId: string, @Body() { isPublic }: ShareMuseumRequestDto): Promise<Museum> {
        return this.museum.share(userId, isPublic);
    }
}

@ApiTags('museum')
@Controller('museums')
@UseGuards(LimitGuard)
@Throttle(FACTORY_LIMIT)
export class PublicMuseumController {
    constructor(private readonly museum: MuseumService) {}

    @Get(':key')
    @Header('Cache-Control', 'no-store')
    @ApiOkResponse({ type: PublicMuseumDto })
    getPublic(@Param() { key }: MuseumKeyParamDto): Promise<PublicMuseum> {
        return this.museum.getPublic(key);
    }
}
