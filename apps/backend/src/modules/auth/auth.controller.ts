import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthTokens } from '@my-app/types';
import { GUEST_LIMIT, LimitGuard, REFRESH_LIMIT } from '../../common/limits';
import { AuthService } from './auth.service';
import { AuthTokensDto, GuestRequestDto, RefreshRequestDto } from './dto/auth.dto';

/** Called by the game server (NextAuth), never by the browser: the refresh token must not get there. */
@ApiTags('auth')
@Controller('auth')
@UseGuards(LimitGuard)
export class AuthController {
    constructor(private readonly auth: AuthService) {}

    @Post('guest')
    @Throttle(GUEST_LIMIT)
    createGuest(@Body() { openedAt }: GuestRequestDto): Promise<AuthTokens> {
        return this.auth.createGuest(openedAt);
    }

    @Post('refresh')
    @HttpCode(200)
    @Throttle(REFRESH_LIMIT)
    @ApiOkResponse({ type: AuthTokensDto })
    refresh(@Body() { refreshToken }: RefreshRequestDto): Promise<AuthTokens> {
        return this.auth.refresh(refreshToken);
    }
}
