import { Body, Controller, Delete, Get, Header, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
    buyMachineRequestSchema,
    upgradeRequestSchema,
    type BuyMachineRequest,
    type FactoryView,
    type UpgradeRequest,
} from '@my-app/types';
import { ZodValidationPipe } from 'nestjs-zod';
import { FACTORY_LIMIT, LimitGuard } from '../../common/limits';
import { AccessGuard, UserId } from '../auth/access.guard';
import { EventIdParamDto } from '../events/dto/event.dto';
import {
    FactoryViewDto,
    LinePositionParamDto,
    MachinePlaceParamDto,
    MoveMachineRequestDto,
    OrderIdParamDto,
    SaleRequestDto,
    SetCombinerRequestDto,
    SetFilterRequestDto,
    EmptyShelfRequestDto,
    FeedCombinerRequestDto,
    SetMachineFilterRequestDto,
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
    buyMachine(
        @UserId() userId: string,
        @IdempotencyKey() key: string,
        @Body(new ZodValidationPipe(buyMachineRequestSchema)) body: BuyMachineRequest,
    ) {
        return this.factory.buyMachine(userId, key, body);
    }

    @Patch('machines')
    @ApiHeader(KEY_HEADER)
    moveMachine(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: MoveMachineRequestDto) {
        return this.factory.moveMachine(userId, key, body);
    }

    /** Gives back a part of the price. */
    @Delete('machines/:line/:slot')
    @ApiHeader(KEY_HEADER)
    removeMachine(@UserId() userId: string, @IdempotencyKey() key: string, @Param() { line, slot }: MachinePlaceParamDto) {
        return this.factory.removeMachine(userId, key, { line, slot });
    }

    /** The recipe of a combiner that is already bought, and how it works. */
    @Patch('combiners')
    @ApiHeader(KEY_HEADER)
    setCombiner(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: SetCombinerRequestDto) {
        return this.factory.setCombiner(userId, key, body);
    }

    /** One part goes by hand from the warehouse into a tray of a combiner. */
    @Post('combiners/parts')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    feedCombiner(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: FeedCombinerRequestDto) {
        return this.factory.feedCombiner(userId, key, body);
    }

    /** A whole tray of a combiner goes back to the warehouse, as much as there is room for. */
    @Patch('combiners/parts')
    @ApiHeader(KEY_HEADER)
    emptyTray(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: FeedCombinerRequestDto) {
        return this.factory.emptyTray(userId, key, body);
    }

    /** One thing goes by hand from the warehouse to a shelf of a packer. */
    @Post('machines/shelf')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    feedShelf(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: EmptyShelfRequestDto) {
        return this.factory.feedShelf(userId, key, body);
    }

    /** What a scanner or a packer takes. Its filter has to be bought first. */
    @Patch('machines/filter')
    @ApiHeader(KEY_HEADER)
    setMachineFilter(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: SetMachineFilterRequestDto) {
        return this.factory.setMachineFilter(userId, key, body);
    }

    /** One kind of goods leaves a packer for the warehouse, as much as there is room for. */
    @Patch('machines/shelf')
    @ApiHeader(KEY_HEADER)
    emptyShelf(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: EmptyShelfRequestDto) {
        return this.factory.emptyShelf(userId, key, body);
    }

    @Post('sales')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    sell(@UserId() userId: string, @IdempotencyKey() key: string, @Body() body: SaleRequestDto) {
        return this.factory.sell(userId, key, body);
    }

    /** The second truck takes everything the order asks for. */
    @Post('orders/:id/delivery')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    deliverOrder(@UserId() userId: string, @IdempotencyKey() key: string, @Param() { id }: OrderIdParamDto) {
        return this.factory.deliverOrder(userId, key, id);
    }

    /** A box from the safe goes on the wall of the museum. */
    @Post('museum/:id')
    @HttpCode(200)
    @ApiHeader(KEY_HEADER)
    hangUp(@UserId() userId: string, @IdempotencyKey() key: string, @Param() { id }: EventIdParamDto) {
        return this.factory.hangUp(userId, key, id);
    }

    /** Back to the safe, if it has a free place. */
    @Delete('museum/:id')
    @ApiHeader(KEY_HEADER)
    takeDown(@UserId() userId: string, @IdempotencyKey() key: string, @Param() { id }: EventIdParamDto) {
        return this.factory.takeDown(userId, key, id);
    }

    @Delete('orders/:id')
    @ApiHeader(KEY_HEADER)
    refuseOrder(@UserId() userId: string, @IdempotencyKey() key: string, @Param() { id }: OrderIdParamDto) {
        return this.factory.refuseOrder(userId, key, id);
    }
}
