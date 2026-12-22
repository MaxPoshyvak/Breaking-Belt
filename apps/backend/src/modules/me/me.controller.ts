import { Body, Controller, Delete, Get, Header, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Me } from '@my-app/types';
import { FACTORY_LIMIT, LimitGuard } from '../../common/limits';
import { AccessGuard, UserId } from '../auth/access.guard';
import { IdentityIdParamDto, MeDto, UpdateMeRequestDto } from './dto/me.dto';
import { MeService } from './me.service';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
@UseGuards(AccessGuard, LimitGuard)
@Throttle(FACTORY_LIMIT)
export class MeController {
    constructor(private readonly me: MeService) {}

    @Get()
    @Header('Cache-Control', 'no-store')
    @ApiOkResponse({ type: MeDto })
    get(@UserId() userId: string): Promise<Me> {
        return this.me.get(userId);
    }

    @Patch()
    @ApiOkResponse({ type: MeDto })
    update(@UserId() userId: string, @Body() body: UpdateMeRequestDto): Promise<Me> {
        return this.me.update(userId, body);
    }

    @Delete()
    async remove(@UserId() userId: string): Promise<null> {
        await this.me.remove(userId);
        return null;
    }

    @Delete('identities/:id')
    @ApiOkResponse({ type: MeDto })
    disconnect(@UserId() userId: string, @Param() { id }: IdentityIdParamDto): Promise<Me> {
        return this.me.disconnect(userId, id);
    }
}
