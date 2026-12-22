import { HISTORY_DAYS } from '@my-app/engine';
import { Prisma, PrismaClient } from '@my-app/database';
import { beltMinuteBoxesSchema, eventTypeSchema, type NewEvent } from '@my-app/types';
import { PrismaPg } from '@prisma/adapter-pg';
import type { BeltStore } from '../world/belt';
import type { DayCount } from '../world/counters';
import type { WaitingEvent } from '../world/pool';

const DAY_MS = 86_400_000;

export const createPrisma = (connectionString: string) =>
    new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 5 }) });

export class WorldStore implements BeltStore {
    constructor(private readonly prisma: PrismaClient) {}

    /** One statement, so the event and its place on the belt are saved together or not at all. */
    async placeBox(minute: Date, slot: number, event: WaitingEvent): Promise<number | null> {
        const stored =
            event.id === undefined
                ? Prisma.sql`
                    INSERT INTO "Event" ("type", "source", "title", "url", "occurredAt", "meta")
                    SELECT ${event.type}, ${event.source}, ${event.title}, ${event.url}, ${event.occurredAt},
                           ${JSON.stringify(event.meta)}::jsonb
                    WHERE NOT EXISTS (
                        SELECT 1 FROM "BeltMinute", jsonb_array_elements("boxes") AS box
                        WHERE "minute" = ${minute} AND (box->>0)::int = ${slot}
                    )
                    RETURNING "id", "type"`
                : Prisma.sql`SELECT "id", "type" FROM "Event" WHERE "id" = ${event.id}`;

        const rows = await this.prisma.$queryRaw<{ id: number }[]>`
            WITH event AS (${stored}),
            placed AS (
                INSERT INTO "BeltMinute" AS belt ("minute", "boxes")
                SELECT ${minute}, jsonb_build_array(jsonb_build_array(${slot}::int, event."type", event."id")) FROM event
                ON CONFLICT ("minute") DO UPDATE SET "boxes" = belt."boxes" || EXCLUDED."boxes"
                WHERE NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(belt."boxes") AS box WHERE (box->>0)::int = ${slot}
                )
                RETURNING 1
            )
            SELECT event."id" FROM event, placed`;
        return rows[0]?.id ?? null;
    }

    /** Saves an AI story. Returns null when the same story is already known. */
    async addStory(event: NewEvent, storyKey: string): Promise<number | null> {
        const [row] = await this.prisma.event.createManyAndReturn({
            data: [{ ...event, storyKey }],
            skipDuplicates: true,
            select: { id: true },
        });
        return row?.id ?? null;
    }

    async saveCounts(counts: DayCount[]): Promise<void> {
        if (counts.length === 0) return;
        const rows = counts.map(({ type, day, count }) => Prisma.sql`(${type}, ${day}::date, ${count}::int)`);
        await this.prisma.$executeRaw`
            INSERT INTO "TypeDayCount" AS total ("type", "day", "count") VALUES ${Prisma.join(rows)}
            ON CONFLICT ("type", "day") DO UPDATE SET "count" = total."count" + EXCLUDED."count"`;
    }

    /** Deletes the history nobody can need any more. Safe to run at any time and any number of times. */
    async deleteOld(now: Date): Promise<{ events: number; minutes: number }> {
        const minutes = await this.prisma.beltMinute.deleteMany({
            where: { minute: { lt: new Date(now.getTime() - HISTORY_DAYS * DAY_MS) } },
        });
        // One day longer than the belt, so a box on the oldest minute still opens its card.
        const events = await this.prisma.event.deleteMany({
            where: { createdAt: { lt: new Date(now.getTime() - (HISTORY_DAYS + 1) * DAY_MS) } },
        });
        return { events: events.count, minutes: minutes.count };
    }

    /**
     * Turns a wrong `ai_release` into `ai_news`, also on the belt minutes that are still to be settled.
     * Returns false when there is no such release. Boxes that are already caught do not change.
     */
    async markNotRelease(eventId: number): Promise<boolean> {
        return this.prisma.$transaction(async (tx) => {
            const { count } = await tx.event.updateMany({
                where: { id: eventId, type: 'ai_release' },
                data: { type: 'ai_news' },
            });
            if (count === 0) return false;

            const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
            const minutes = await tx.$queryRaw<{ minute: Date; boxes: unknown }[]>`
                SELECT "minute", "boxes" FROM "BeltMinute"
                WHERE "minute" >= ${new Date(event.createdAt.getTime() - 60_000)}
                  AND "boxes" @> ${JSON.stringify([['ai_release', eventId]])}::jsonb
                FOR UPDATE`;
            for (const { minute, boxes } of minutes) {
                const fixed = beltMinuteBoxesSchema
                    .parse(boxes)
                    .map(([slot, type, id]) => [slot, id === eventId ? 'ai_news' : type, id]);
                await tx.beltMinute.update({ where: { minute }, data: { boxes: fixed } });
            }

            const day = new Date(event.occurredAt.toISOString().slice(0, 10));
            await tx.typeDayCount.updateMany({
                where: { type: eventTypeSchema.enum.ai_release, day, count: { gt: 0 } },
                data: { count: { decrement: 1 } },
            });
            await tx.typeDayCount.upsert({
                where: { type_day: { type: eventTypeSchema.enum.ai_news, day } },
                create: { type: eventTypeSchema.enum.ai_news, day, count: 1 },
                update: { count: { increment: 1 } },
            });
            return true;
        });
    }
}
