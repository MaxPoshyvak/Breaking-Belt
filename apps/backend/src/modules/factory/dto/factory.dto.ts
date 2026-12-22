import {
    buyMachineRequestSchema,
    factoryViewSchema,
    linePositionParamSchema,
    moveMachineRequestSchema,
    saleRequestSchema,
    setFilterRequestSchema,
} from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class FactoryViewDto extends createZodDto(factoryViewSchema) {}
export class LinePositionParamDto extends createZodDto(linePositionParamSchema) {}
export class SetFilterRequestDto extends createZodDto(setFilterRequestSchema) {}
export class BuyMachineRequestDto extends createZodDto(buyMachineRequestSchema) {}
export class MoveMachineRequestDto extends createZodDto(moveMachineRequestSchema) {}
export class SaleRequestDto extends createZodDto(saleRequestSchema) {}
