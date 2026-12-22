import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthTokens, UpgradeToken } from '@my-app/types';
import { GUEST_LIMIT, LimitGuard, OAUTH_LIMIT, REFRESH_LIMIT } from '../../common/limits';
import { AccessGuard, UserId } from './access.guard';
import { AuthService } from './auth.service';
import { AuthTokensDto, GuestRequestDto, OauthRequestDto, RefreshRequestDto, UpgradeTokenDto } from './dto/auth.dto';

/** Everything that gives out tokens is called by the game server (NextAuth), never by the browser. */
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

    /** Signs in, saves a guest, or connects one more provider: the upgrade token says who is asking. */
    @Post('oauth')
    @HttpCode(200)
    @Throttle(OAUTH_LIMIT)
    @ApiOkResponse({ type: AuthTokensDto })
    signIn(@Body() body: OauthRequestDto): Promise<AuthTokens> {
        return this.auth.signIn(body);
    }

    @Post('upgrade-token')
    @HttpCode(200)
    @Throttle(OAUTH_LIMIT)
    @UseGuards(AccessGuard)
    @ApiBearerAuth()
    @ApiOkResponse({ type: UpgradeTokenDto })
    createUpgradeToken(@UserId() userId: string): Promise<UpgradeToken> {
        return this.auth.createUpgradeToken(userId);
    }

    /** Called by the browser. The cookie of this browser is cleared by NextAuth. */
    @Post('logout-all')
    @HttpCode(200)
    @UseGuards(AccessGuard)
    @ApiBearerAuth()
    async signOutEverywhere(@UserId() userId: string): Promise<null> {
        await this.auth.signOutEverywhere(userId);
        return null;
    }
}
