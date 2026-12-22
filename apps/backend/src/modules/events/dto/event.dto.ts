import { eventCardSchema, eventIdParamSchema } from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class EventIdParamDto extends createZodDto(eventIdParamSchema) {}
export class EventCardDto extends createZodDto(eventCardSchema) {}
