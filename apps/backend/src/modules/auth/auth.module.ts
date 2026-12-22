import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { LimitsModule } from '../../common/limits';
import { ENV, type Env } from '../../config/env';
import { AccessGuard } from './access.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PROVIDER_URLS, ProviderTokens, providerUrls } from './provider-tokens';
import { TokenService } from './token.service';

@Module({
    imports: [
        LimitsModule,
        JwtModule.registerAsync({ inject: [ENV], useFactory: (env: Env) => ({ secret: env.JWT_SECRET }) }),
    ],
    controllers: [AuthController],
    providers: [AuthService, TokenService, AccessGuard, ProviderTokens, { provide: PROVIDER_URLS, useValue: providerUrls }],
    exports: [TokenService, AccessGuard],
})
export class AuthModule {}
