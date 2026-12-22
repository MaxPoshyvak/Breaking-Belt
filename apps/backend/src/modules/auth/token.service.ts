import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { tokenPayloadSchema, type AuthTokens, type TokenPayload } from '@my-app/types';
import { apiError } from '../../common/api-error';

const ACCESS_SECONDS = 15 * 60;
const REFRESH_SECONDS = 30 * 24 * 60 * 60;

/** Our own tokens (ARCHITECTURE.md §5). They are signed, not stored. */
@Injectable()
export class TokenService {
    constructor(private readonly jwt: JwtService) {}

    issue(userId: string, version: number): AuthTokens {
        const sign = (kind: TokenPayload['kind'], expiresIn: number) =>
            this.jwt.sign({ sub: userId, kind, version } satisfies TokenPayload, { expiresIn });
        return {
            userId,
            accessToken: sign('access', ACCESS_SECONDS),
            accessExpiresAt: Date.now() + ACCESS_SECONDS * 1000,
            refreshToken: sign('refresh', REFRESH_SECONDS),
        };
    }

    verify(token: string, kind: TokenPayload['kind']): TokenPayload {
        try {
            const payload = tokenPayloadSchema.parse(this.jwt.verify(token));
            if (payload.kind === kind) return payload;
        } catch {
            // Expired, forged or not a token at all: the answer is the same.
        }
        throw new UnauthorizedException(apiError('UNAUTHORIZED', 'The token is not valid'));
    }
}
