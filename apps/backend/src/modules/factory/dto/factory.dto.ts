import {
    factoryViewSchema,
    linePositionParamSchema,
    emptyShelfRequestSchema,
    feedCombinerRequestSchema,
    machinePlaceParamSchema,
    moveMachineRequestSchema,
    orderIdParamSchema,
    saleRequestSchema,
    setCombinerRequestSchema,
    setMachineFilterRequestSchema,
    setFilterRequestSchema,
} from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class FactoryViewDto extends createZodDto(factoryViewSchema) {}
export class LinePositionParamDto extends createZodDto(linePositionParamSchema) {}
export class SetFilterRequestDto extends createZodDto(setFilterRequestSchema) {}
export class MachinePlaceParamDto extends createZodDto(machinePlaceParamSchema) {}
export class MoveMachineRequestDto extends createZodDto(moveMachineRequestSchema) {}
export class OrderIdParamDto extends createZodDto(orderIdParamSchema) {}
export class SetCombinerRequestDto extends createZodDto(setCombinerRequestSchema) {}
export class SetMachineFilterRequestDto extends createZodDto(setMachineFilterRequestSchema) {}
export class FeedCombinerRequestDto extends createZodDto(feedCombinerRequestSchema) {}
export class EmptyShelfRequestDto extends createZodDto(emptyShelfRequestSchema) {}
export class SaleRequestDto extends createZodDto(saleRequestSchema) {}
