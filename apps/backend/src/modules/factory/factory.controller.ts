import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { upgradeRequestSchema, type FactoryView, type UpgradeRequest } from '@my-app/types';
import { ZodValidationPipe } from 'nestjs-zod';
import { FACTORY_LIMIT, LimitGuard } from '../../common/limits';
import { AccessGuard, UserId } from '../auth/access.guard';
import {
    BuyMachineRequestDto,
    FactoryViewDto,
    LinePositionParamDto,
    MoveMachineRequestDto,
    SaleRequestDto,
    SetFilterRequestDto,
} from './dto/factory.dto';
import { FactoryService } from './factory.service';
import { IdempotencyKey } from './idempotency-key';

const KEY_HEADER = { name: 'Idempotency-Key', required: true, description: 'UUID. A repeat returns the first answer.' };

/** Every answer is the whole new state of the factory. */
@ApiTags('factory')
@ApiBearerAuth()
@Controller('factory')
@UseGuards(AccessGuard, LimitGuard)
@Throttle(FACTORY_LIMIT)
@ApiOkResponse({ type: FactoryViewDto })
export class FactoryController {
    constructor(private readonly factory: FactoryService) {}

    @Get()
    @Header('Cache-Control', 'no-store')
    getFactory(@UserId() userId: string): Promise<FactoryView> {
        return this.factory.getFactory(userId);
    }

    @Post('upgrades')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    upgrade(@UserId() userId: string, @IdempotencyKey() key: string, @Body(new ZodValidationPipe(upgradeRequestSchema)) body: UpgradeRequest) {
        return this.factory.upgrade(userId, key, body);
    }

    @Post('lines')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    addLine(@UserId() userId: string, @IdempotencyKey() key: string) {
        return this.factory.addLine(userId, key);
    }

    @Patch('lines/:position/filter')
    @ApiHeader(KEY_HEADER)
    setFilter(
        @UserId() userId: string,
        @IdempotencyKey() key: string,
        @Param() { position }: LinePositionParamDto,
        @Body() { filter }: SetFilterRequestDto,
    ) {
        return this.factory.setFilter(userId, key, position, filter);
    }

    @Post('machines')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    buyMachine(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: BuyMachineRequestDto) {
        return this.factory.buyMachine(userId, key, body);
    }

    @Patch('machines')
    @ApiHeader(KEY_HEADER)
    moveMachine(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: MoveMachineRequestDto) {
        return this.factory.moveMachine(userId, key, body);
    }

    @Post('sales')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    sell(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: SaleRequestDto) {
        return this.factory.sell(userId, key, body);
    }
}
