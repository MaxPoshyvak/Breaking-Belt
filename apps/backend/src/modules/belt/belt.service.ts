import { Injectable } from '@nestjs/common';
import { GUEST_KEEP_MINUTES, LONGEST_DELAY_MS, slotTime } from '@my-app/engine';
import { beltMinuteBoxesSchema, type BeltSlot, type RecentBelt } from '@my-app/types';
import { PrismaService } from '../prisma/prisma.service';

const RECENT_MS = 2 * 60_000;
const MINUTE_MS = 60_000;
/** The oldest box a guest can still catch. */
const MAX_RECENT_MS = GUEST_KEEP_MINUTES * MINUTE_MS + LONGEST_DELAY_MS;

@Injectable()
export class BeltService {
    constructor(private readonly prisma: PrismaService) {}

    /** Boxes since the given moment and the ones still to come, oldest first. Empty places are left out. */
    async getRecent(now: number, since = now - RECENT_MS): Promise<RecentBelt> {
        const from = Math.max(since, now - MAX_RECENT_MS);
        const minutes = await this.prisma.beltMinute.findMany({
            where: { minute: { gt: new Date(from - MINUTE_MS) } },
            orderBy: { minute: 'asc' },
        });
        const boxes = minutes
            .flatMap(({ minute, slotSeconds, boxes }) =>
                beltMinuteBoxesSchema.parse(boxes).map(([slot, type, eventId]) => ({
                    slotAt: slotTime({ minute: minute.getTime(), slot }, slotSeconds),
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
