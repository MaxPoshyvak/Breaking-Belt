import { authTokensSchema, guestRequestSchema, refreshRequestSchema } from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class GuestRequestDto extends createZodDto(guestRequestSchema) {}
export class RefreshRequestDto extends createZodDto(refreshRequestSchema) {}
export class AuthTokensDto extends createZodDto(authTokensSchema) {}
