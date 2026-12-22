import {
    authTokensSchema,
    guestRequestSchema,
    oauthRequestSchema,
    refreshRequestSchema,
    upgradeTokenSchema,
} from '@my-app/types';
import { createZodDto } from 'nestjs-zod';

export class GuestRequestDto extends createZodDto(guestRequestSchema) {}
export class RefreshRequestDto extends createZodDto(refreshRequestSchema) {}
export class OauthRequestDto extends createZodDto(oauthRequestSchema) {}
export class UpgradeTokenDto extends createZodDto(upgradeTokenSchema) {}
export class AuthTokensDto extends createZodDto(authTokensSchema) {}
