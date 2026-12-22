import { Injectable, NotFoundException } from '@nestjs/common';
import { eventCardSchema, type EventCard } from '@my-app/types';
import { apiError } from '../../common/api-error';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EventsService {
    constructor(private readonly prisma: PrismaService) {}

    async getById(id: number): Promise<EventCard> {
        const event = await this.prisma.event.findUnique({ where: { id } });
        if (!event) throw new NotFoundException(apiError('EVENT_NOT_FOUND', 'Event not found'));
        return eventCardSchema.parse({ ...event, occurredAt: event.occurredAt.toISOString() });
    }
}
