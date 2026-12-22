import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { meSchema, type Me, type UpdateMeRequest } from '@my-app/types';
import { apiError } from '../../common/api-error';
import { PrismaService } from '../prisma/prisma.service';

const withIdentities = { identities: { orderBy: { createdAt: 'asc' } } } as const;

@Injectable()
export class MeService {
    constructor(private readonly prisma: PrismaService) {}

    async get(userId: string): Promise<Me> {
        return meSchema.parse(
            await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: withIdentities }),
        );
    }

    async update(userId: string, data: UpdateMeRequest): Promise<Me> {
        return meSchema.parse(await this.prisma.user.update({ where: { id: userId }, data, include: withIdentities }));
    }

    /** The factory, the sign-ins and the messages go together with the user. */
    async remove(userId: string): Promise<void> {
        await this.prisma.user.deleteMany({ where: { id: userId } });
    }

    async disconnect(userId: string, identityId: string): Promise<Me> {
        await this.prisma.$transaction(async (tx) => {
            // Two parallel requests must not take away the last two ways to sign in.
            await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
            const identities = await tx.identity.findMany({ where: { userId } });
            if (!identities.some(({ id }) => id === identityId)) {
                throw new NotFoundException(apiError('NOT_FOUND', 'This account has no such identity'));
            }
            if (identities.length === 1) {
                throw new ConflictException(apiError('LAST_SIGN_IN_METHOD', 'The last way to sign in must stay'));
            }
            await tx.identity.delete({ where: { id: identityId } });
        });
        return this.get(userId);
    }
}
