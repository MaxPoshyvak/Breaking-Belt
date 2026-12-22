import { CanActivate, createParamDecorator, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { apiError } from '../../common/api-error';
import type { PlayerRequest } from '../../common/player-request';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token.service';

/** Lets in only requests with our access token. "Sign out everywhere" and a deleted account work at once. */
@Injectable()
export class AccessGuard implements CanActivate {
    constructor(
        private readonly tokens: TokenService,
        private readonly prisma: PrismaService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<PlayerRequest>();
        const [scheme, token] = (request.get('authorization') ?? '').split(' ');
        const { sub, version } = this.tokens.verify(scheme === 'Bearer' && token ? token : '', 'access');
        const user = await this.prisma.user.findUnique({ where: { id: sub }, select: { tokenVersion: true } });
        if (user?.tokenVersion !== version) {
            throw new UnauthorizedException(apiError('UNAUTHORIZED', 'The session has ended'));
        }
        request.userId = sub;
        return true;
    }
}

export const UserId = createParamDecorator((_: unknown, context: ExecutionContext): string => {
    const { userId } = context.switchToHttp().getRequest<PlayerRequest>();
    if (!userId) throw new Error('@UserId needs AccessGuard');
    return userId;
});
