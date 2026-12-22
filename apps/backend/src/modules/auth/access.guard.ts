import { CanActivate, createParamDecorator, ExecutionContext, Injectable } from '@nestjs/common';
import type { PlayerRequest } from '../../common/player-request';
import { TokenService } from './token.service';

/** Lets in only requests with our access token. */
@Injectable()
export class AccessGuard implements CanActivate {
    constructor(private readonly tokens: TokenService) {}

    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<PlayerRequest>();
        const [scheme, token] = (request.get('authorization') ?? '').split(' ');
        request.userId = this.tokens.verify(scheme === 'Bearer' && token ? token : '', 'access').sub;
        return true;
    }
}

export const UserId = createParamDecorator((_: unknown, context: ExecutionContext): string => {
    const { userId } = context.switchToHttp().getRequest<PlayerRequest>();
    if (!userId) throw new Error('@UserId needs AccessGuard');
    return userId;
});
