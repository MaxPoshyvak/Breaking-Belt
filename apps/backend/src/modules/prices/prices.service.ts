import { Injectable } from '@nestjs/common';
import type { Prisma } from '@my-app/database';
import { BASE_MULTIPLIERS } from '@my-app/engine';
import { priceMultipliersSchema, type PriceMultipliers } from '@my-app/types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PricesService {
    constructor(private readonly prisma: PrismaService) {}

    /** The newest multiplier of every type. The worker sets them once a day. */
    async getMultipliers(client: Prisma.TransactionClient = this.prisma): Promise<PriceMultipliers> {
        const rows = await client.typePrice.findMany({ distinct: ['type'], orderBy: [{ type: 'asc' }, { day: 'desc' }] });
        const known = Object.fromEntries(rows.map(({ type, multiplier }) => [type, multiplier]));
        return priceMultipliersSchema.parse({ ...BASE_MULTIPLIERS, ...known });
    }
}
