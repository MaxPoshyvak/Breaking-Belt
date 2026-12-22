import { identityIdParamSchema, meSchema, updateMeRequestSchema } from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class MeDto extends createZodDto(meSchema) {}
export class UpdateMeRequestDto extends createZodDto(updateMeRequestSchema) {}
export class IdentityIdParamDto extends createZodDto(identityIdParamSchema) {}
