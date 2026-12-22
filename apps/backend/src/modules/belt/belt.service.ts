import { Injectable } from '@nestjs/common';
import { slotTime } from '@my-app/engine';
import { beltMinuteBoxesSchema, type BeltSlot, type RecentBelt } from '@my-app/types';
import { PrismaService } from '../prisma/prisma.service';

const RECENT_MS = 2 * 60_000;
const MINUTE_MS = 60_000;

@Injectable()
export class BeltService {
    constructor(private readonly prisma: PrismaService) {}

    /** Boxes of the last 2 minutes, oldest first. Empty places are left out. */
    async getRecent(now: number): Promise<RecentBelt> {
        const from = now - RECENT_MS;
        const minutes = await this.prisma.beltMinute.findMany({
            where: { minute: { gt: new Date(from - MINUTE_MS) } },
            orderBy: { minute: 'asc' },
        });
        const boxes = minutes
            .flatMap(({ minute, boxes }) =>
                beltMinuteBoxesSchema.parse(boxes).map(([slot, type, eventId]) => ({
                    slotAt: slotTime({ minute: minute.getTime(), slot }),
                    type,
                    eventId,
                })),
            )
            .filter(({ slotAt }) => slotAt >= from)
            .sort((a, b) => a.slotAt - b.slotAt);

        const events = await this.prisma.event.findMany({
            where: { id: { in: boxes.map(({ eventId }) => eventId) } },
            select: { id: true, title: true },
        });
        const titles = new Map(events.map(({ id, title }) => [id, title]));
        const slots = boxes.flatMap(({ slotAt, type, eventId }): BeltSlot[] => {
            const title = titles.get(eventId);
            return title === undefined ? [] : [{ slotAt, box: { eventId, type, title } }];
        });
        return { now, slots };
    }
}
