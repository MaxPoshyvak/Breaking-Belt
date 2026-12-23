import { comparedDays, EVENT_KEEP_DAYS, GUEST_KEEP_DAYS, HISTORY_DAYS, HOT_TOPIC, nextMultiplier, PRICE_CHANGE, SLOT_SECONDS } from '@my-app/engine';
import { Prisma, PrismaClient } from '@my-app/database';
import { beltMinuteBoxesSchema, EVENT_TYPES, eventTypeSchema } from '@my-app/types';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Story } from '../sources/story';
import type { BeltStore } from '../world/belt';
import type { DayCount } from '../world/counters';
import type { WaitingEvent } from '../world/pool';

const DAY_MS = 86_400_000;

export const createPrisma = (connectionString: string) =>
    new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 5 }) });

/** Where the counters have been counted up to. */
export interface PositionMove {
    /** The place this worker has read or saved last. Null when there was none. */
    from: string | null;
    to: string;
}

const STREAM = 'wikipedia';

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
                INSERT INTO "BeltMinute" AS belt ("minute", "slotSeconds", "boxes")
                SELECT ${minute}, ${SLOT_SECONDS}::int, jsonb_build_array(jsonb_build_array(${slot}::int, event."type", event."id"))
                FROM event
                ON CONFLICT ("minute") DO UPDATE SET "boxes" = belt."boxes" || EXCLUDED."boxes"
                WHERE NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(belt."boxes") AS box WHERE (box->>0)::int = ${slot}
                )
                RETURNING 1
            )
            SELECT event."id" FROM event, placed`;
        return rows[0]?.id ?? null;
    }

    /**
     * After the belt has got faster, the minutes that are being filled now may still have the old slots. They get the
     * new numbers, so one minute never mixes both. Older minutes stay as they are.
     */
    async renumberSlots(now: Date): Promise<void> {
        await this.prisma.$executeRaw`
            UPDATE "BeltMinute" AS belt SET "slotSeconds" = ${SLOT_SECONDS}::int, "boxes" = (
                SELECT COALESCE(jsonb_agg(jsonb_set(box, '{0}', to_jsonb((box->>0)::int * belt."slotSeconds" / ${SLOT_SECONDS}::int))), '[]')
                FROM jsonb_array_elements(belt."boxes") AS box
            )
            WHERE "minute" > ${new Date(now.getTime() - 60_000)} AND "slotSeconds" <> ${SLOT_SECONDS}::int`;
    }

    /** Saves a story. Returns null when the same story is already known. */
    async addStory({ event, key, alsoKnownAs = [] }: Story): Promise<number | null> {
        const isKnown = alsoKnownAs.length > 0 && (await this.prisma.event.count({ where: { storyKey: { in: alsoKnownAs } } })) > 0;
        if (isKnown) return null;
        const [row] = await this.prisma.event.createManyAndReturn({
            data: [{ ...event, storyKey: key }],
            skipDuplicates: true,
            select: { id: true },
        });
        return row?.id ?? null;
    }

    /**
     * Adds the counters and moves the place in the stream, both or none. Returns false and saves nothing
     * when the place is not where this worker left it: another worker has counted these events.
     */
    async saveCounts(counts: DayCount[], move?: PositionMove): Promise<boolean> {
        return this.prisma.$transaction(async (tx) => {
            if (move) {
                const moved = await tx.$executeRaw`
                    INSERT INTO "StreamPosition" AS old ("source", "position", "savedAt")
                    VALUES (${STREAM}, ${move.to}, ${new Date()})
                    ON CONFLICT ("source") DO UPDATE SET "position" = EXCLUDED."position", "savedAt" = EXCLUDED."savedAt"
                    WHERE old."position" = ${move.from}`;
                if (moved === 0) return false;
            }
            if (counts.length === 0) return true;
            const rows = counts.map(({ type, day, count }) => Prisma.sql`(${type}, ${day}::date, ${count}::int)`);
            await tx.$executeRaw`
                INSERT INTO "TypeDayCount" AS total ("type", "day", "count") VALUES ${Prisma.join(rows)}
                ON CONFLICT ("type", "day") DO UPDATE SET "count" = total."count" + EXCLUDED."count"`;
            return true;
        });
    }

    async getPosition(): Promise<{ position: string; savedAt: Date } | null> {
        return this.prisma.streamPosition.findUnique({ where: { source: STREAM } });
    }

    /** Articles that must not become hot again yet. */
    async getHotTopics(now: Date): Promise<{ source: string; title: string; occurredAt: Date }[]> {
        const since = new Date(now.getTime() - HOT_TOPIC.repeatHours * 3_600_000);
        return this.prisma.event.findMany({
            where: { type: eventTypeSchema.enum.hot_topic, createdAt: { gte: since } },
            select: { source: true, title: true, occurredAt: true },
        });
    }

    /** Deletes the history nobody can need any more. Safe to run at any time and any number of times. */
    async deleteOld(now: Date): Promise<{ events: number; minutes: number; actions: number; guests: number }> {
        const minutes = await this.prisma.beltMinute.deleteMany({
            where: { minute: { lt: new Date(now.getTime() - HISTORY_DAYS * DAY_MS) } },
        });
        // One day longer than the belt, so a box on the oldest minute still opens its card.
        const events = await this.prisma.event.deleteMany({
            where: { createdAt: { lt: new Date(now.getTime() - EVENT_KEEP_DAYS * DAY_MS) } },
        });
        const actions = await this.prisma.actionLog.deleteMany({
            where: { createdAt: { lt: new Date(now.getTime() - DAY_MS) } },
        });
        // The factory and everything in it go together with the guest.
        const guests = await this.prisma.user.deleteMany({
            where: {
                isGuest: true,
                OR: [
                    { lastSeenAt: { lt: new Date(now.getTime() - GUEST_KEEP_DAYS * DAY_MS) } },
                    // The player has opened another saved factory instead.
                    { deleteAfter: { lt: now } },
                ],
            },
        });
        await this.prisma.upgradeToken.deleteMany({ where: { expiresAt: { lt: now } } });
        return { events: events.count, minutes: minutes.count, actions: actions.count, guests: guests.count };
    }

    /** Sets the prices of the current UTC day from the counters of the days before. Running it again changes nothing. */
    async updatePrices(now: Date): Promise<void> {
        const today = new Date(now.toISOString().slice(0, 10));
        const daysAgo = (days: number) => new Date(today.getTime() - days * DAY_MS);
        const counts = await this.prisma.typeDayCount.findMany({
            where: { day: { gte: daysAgo(PRICE_CHANGE.rareDays), lt: today } },
        });
        const knownDays = new Set(counts.map(({ day }) => day.getTime())).size;
        for (const type of EVENT_TYPES) {
            const from = daysAgo(comparedDays(type));
            const happened = counts
                .filter((row) => row.type === type && row.day >= from)
                .reduce((sum, { count }) => sum + count, 0);
            const previous = await this.prisma.typePrice.findFirst({
                where: { type, day: { lt: today } },
                orderBy: { day: 'desc' },
            });
            const multiplier = nextMultiplier(type, happened, knownDays, previous?.multiplier ?? 1000);
            await this.prisma.typePrice.upsert({
                where: { type_day: { type, day: today } },
                create: { type, day: today, multiplier },
                update: { multiplier },
            });
        }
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
