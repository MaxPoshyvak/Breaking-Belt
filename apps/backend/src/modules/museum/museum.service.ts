import { randomBytes } from 'node:crypto';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { MuseumItem, Prisma } from '@my-app/database';
import { museumSchema, publicMuseumSchema, type Museum, type PublicMuseum } from '@my-app/types';
import { apiError } from '../../common/api-error';
import { PrismaService } from '../prisma/prisma.service';

/** The newest event first, whenever it was hung. */
const withPictures = { museumItems: { orderBy: [{ caughtAt: 'desc' }, { eventId: 'desc' }] } } as const satisfies Prisma.FactoryInclude;

const toPicture = (item: MuseumItem) => ({ ...item, caughtAt: item.caughtAt.getTime() });

@Injectable()
export class MuseumService {
    constructor(private readonly prisma: PrismaService) {}

    async get(userId: string): Promise<Museum> {
        const factory = await this.prisma.factory.findUnique({ where: { userId }, include: withPictures });
        if (!factory) throw new NotFoundException(apiError('FACTORY_NOT_FOUND', 'This player has no factory'));
        return museumSchema.parse({ pictures: factory.museumItems.map(toPicture), key: factory.museumKey });
    }

    /** Turning it off kills the address. The next one is new. */
    async share(userId: string, isPublic: boolean): Promise<Museum> {
        if (!isPublic) {
            await this.prisma.factory.updateMany({ where: { userId }, data: { museumKey: null } });
            return this.get(userId);
        }
        const { isGuest } = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
        if (isGuest) throw new ForbiddenException(apiError('ACCOUNT_NEEDED', 'A guest can not have a public page'));
        // Turned on twice, it keeps the first address.
        await this.prisma.factory.updateMany({
            where: { userId, museumKey: null },
            data: { museumKey: randomBytes(12).toString('base64url') },
        });
        return this.get(userId);
    }

    /** Anybody can ask. The schema lets out only what the event itself says and the day it was caught. */
    async getPublic(key: string): Promise<PublicMuseum> {
        const factory = await this.prisma.factory.findUnique({ where: { museumKey: key }, include: withPictures });
        if (!factory) throw new NotFoundException(apiError('MUSEUM_NOT_FOUND', 'There is no such museum'));
        return publicMuseumSchema.parse({ pictures: factory.museumItems.map(toPicture) });
    }
}
