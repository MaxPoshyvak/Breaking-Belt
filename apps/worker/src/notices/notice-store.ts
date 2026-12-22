import { BeltHistory, factoryParts, toState, type PrismaClient } from '@my-app/database';
import { countSlots, NOTIFIER, slotTime, warehouseSlots } from '@my-app/engine';
import {
    beltMinuteBoxesSchema,
    eventTypeSchema,
    factoryLineSchema,
    factoryMachineSchema,
    localeSchema,
    type EventType,
    type FactoryLine,
    type FactoryMachine,
} from '@my-app/types';
import { z } from 'zod';
import { localTime } from './local-time';
import type { Locale, NoticeEvent } from './texts';

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** A player with a notifier on a line, whom the bot may write to. */
export interface Watcher {
    userId: string;
    chatId: string;
    locale: Locale;
    timezone: string;
    digestDay: string | null;
    lines: Pick<FactoryLine, 'position' | 'filter'>[];
    machines: FactoryMachine[];
}

export interface BeltEvent {
    id: number;
    type: EventType;
    title: string;
}

export interface PendingNotice {
    id: string;
    userId: string;
    chatId: string;
    locale: Locale;
    event: NoticeEvent;
}

const linesSchema = z.array(factoryLineSchema.pick({ position: true, filter: true }));
const machinesSchema = z.array(factoryMachineSchema);
const TELEGRAM = { provider: 'telegram', canMessage: true, telegramId: { not: null } } as const;
/** They count towards the limit of the day. */
const INSTANT = ['pending', 'sent', 'failed'];
const toLocale = (value: string | null): Locale => localeSchema.catch('en').parse(value);

export class NoticeStore {
    private readonly history = new BeltHistory();

    constructor(private readonly prisma: PrismaClient) {}

    async getWatchers(): Promise<Watcher[]> {
        const users = await this.prisma.user.findMany({
            where: { identities: { some: TELEGRAM }, factory: { machines: { some: { kind: 'notifier' } } } },
            include: { identities: { where: TELEGRAM }, factory: { include: { lines: true, machines: true } } },
        });
        return users.flatMap(({ id, identities: [telegram], factory, locale, timezone, digestDay }) => {
            if (!telegram?.telegramId || !factory) return [];
            return {
                userId: id,
                chatId: telegram.telegramId,
                locale: toLocale(locale),
                timezone: timezone ?? 'UTC',
                digestDay: digestDay?.toISOString().slice(0, 10) ?? null,
                lines: linesSchema.parse(factory.lines),
                machines: machinesSchema.parse(factory.machines),
            };
        });
    }

    /** Boxes on the belt since the given moment, also the ones that are still to come. */
    async getBelt(since: Date): Promise<BeltEvent[]> {
        const minutes = await this.prisma.beltMinute.findMany({
            where: { minute: { gt: new Date(since.getTime() - MINUTE_MS) } },
        });
        const ids = minutes.flatMap(({ minute, boxes }) =>
            beltMinuteBoxesSchema
                .parse(boxes)
                .filter(([slot]) => slotTime({ minute: minute.getTime(), slot }) >= since.getTime())
                .map(([, , id]) => id),
        );
        const events = await this.prisma.event.findMany({
            where: { id: { in: ids } },
            select: { id: true, type: true, title: true },
            orderBy: { id: 'asc' },
        });
        return events.map((event) => ({ ...event, type: eventTypeSchema.parse(event.type) }));
    }

    /**
     * Remembers what has to be sent. An event that is already known is skipped, so a retry adds nothing.
     * After the limit of the day the rest waits for the evening list. The most important events come first.
     */
    async addNotices({ userId, timezone }: Watcher, eventIds: number[], now: Date): Promise<void> {
        const known = await this.prisma.notification.count({ where: { userId, eventId: { in: eventIds } } });
        if (known === eventIds.length) return;
        await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
            const recent = await tx.notification.findMany({
                where: { userId, OR: [{ eventId: { in: eventIds } }, { createdAt: { gt: new Date(now.getTime() - 2 * DAY_MS) } }] },
                select: { eventId: true, status: true, createdAt: true },
            });
            const { day } = localTime(now, timezone);
            const today = recent.filter(
                ({ status, createdAt }) => INSTANT.includes(status) && localTime(createdAt, timezone).day === day,
            );
            const room = Math.max(0, NOTIFIER.instantPerDay - today.length);
            const old = new Set(recent.map(({ eventId }) => eventId));
            await tx.notification.createMany({
                data: eventIds
                    .filter((eventId) => !old.has(eventId))
                    .map((eventId, index) => ({
                        userId,
                        eventId,
                        status: index < room ? 'pending' : 'digest',
                        createdAt: now,
                    })),
                skipDuplicates: true,
            });
        });
    }

    async getPending(): Promise<PendingNotice[]> {
        const rows = await this.prisma.notification.findMany({
            where: { status: 'pending', user: { identities: { some: TELEGRAM } } },
            include: { event: true, user: { include: { identities: { where: TELEGRAM } } } },
            orderBy: { createdAt: 'asc' },
            take: 200,
        });
        return rows.flatMap(({ id, userId, event, user }) => {
            const chatId = user.identities[0]?.telegramId;
            if (!chatId) return [];
            const type = eventTypeSchema.parse(event.type);
            return { id, userId, chatId, locale: toLocale(user.locale), event: { ...event, type } };
        });
    }

    /** Messages that could not be sent in time go to the evening list instead. */
    async postponeOld(before: Date): Promise<void> {
        await this.prisma.notification.updateMany({
            where: { status: 'pending', createdAt: { lt: before } },
            data: { status: 'digest' },
        });
    }

    /**
     * Marks a message as sent before it is sent. False when somebody else has it already.
     * A crash in between loses the message, but nobody ever gets it twice.
     */
    async claim(id: string, now: Date): Promise<boolean> {
        const { count } = await this.prisma.notification.updateMany({
            where: { id, status: 'pending' },
            data: { status: 'sent', sentAt: now },
        });
        return count === 1;
    }

    async setStatus(id: string, status: 'pending' | 'failed'): Promise<void> {
        await this.prisma.notification.updateMany({ where: { id }, data: { status, sentAt: null } });
    }

    /** Players who have connected Telegram and have not heard from the bot yet. The site saves their language right after the sign-in. */
    async getUnwelcomed(): Promise<{ id: string; userId: string; chatId: string; locale: Locale }[]> {
        const rows = await this.prisma.identity.findMany({
            where: { ...TELEGRAM, isWelcomed: false, user: { locale: { not: null } } },
            include: { user: { select: { locale: true } } },
            orderBy: { createdAt: 'asc' },
            take: 100,
        });
        return rows.flatMap(({ id, userId, telegramId, user }) =>
            telegramId ? { id, userId, chatId: telegramId, locale: toLocale(user.locale) } : [],
        );
    }

    /** Like `claim`: false when somebody else says hello already. */
    async claimWelcome(id: string): Promise<boolean> {
        const { count } = await this.prisma.identity.updateMany({
            where: { id, isWelcomed: false },
            data: { isWelcomed: true },
        });
        return count === 1;
    }

    async returnWelcome(id: string): Promise<void> {
        await this.prisma.identity.updateMany({ where: { id }, data: { isWelcomed: false } });
    }

    /** The language of the player behind a chat. Null when the chat is not connected to a factory. */
    async getLocale(chatId: string): Promise<Locale | null> {
        const identity = await this.prisma.identity.findFirst({
            where: { ...TELEGRAM, telegramId: chatId },
            select: { user: { select: { locale: true } } },
        });
        return identity && toLocale(identity.user.locale);
    }

    /** The user has blocked the bot. The game shows it until they sign in with Telegram again, then the bot says hello again. */
    async turnOff(userId: string): Promise<void> {
        await this.prisma.identity.updateMany({ where: { userId, provider: 'telegram' }, data: { canMessage: false, isWelcomed: false } });
    }

    /** False when the list of this day is already taken. */
    async claimDigest({ userId, digestDay }: Watcher, day: string): Promise<boolean> {
        const { count } = await this.prisma.user.updateMany({
            where: { id: userId, digestDay: digestDay === null ? null : new Date(digestDay) },
            data: { digestDay: new Date(day) },
        });
        return count === 1;
    }

    /** The list was not sent after all. */
    async returnDigest({ userId, digestDay }: Watcher): Promise<void> {
        await this.prisma.user.updateMany({
            where: { id: userId },
            data: { digestDay: digestDay === null ? null : new Date(digestDay) },
        });
    }

    async getWaiting(userId: string, now: Date): Promise<{ id: string; title: string; url: string }[]> {
        const rows = await this.prisma.notification.findMany({
            where: { userId, status: 'digest', createdAt: { gt: new Date(now.getTime() - DAY_MS) } },
            include: { event: true },
            orderBy: { createdAt: 'asc' },
        });
        return rows.map(({ id, event: { title, url } }) => ({ id, title, url }));
    }

    async markListed(ids: string[]): Promise<void> {
        await this.prisma.notification.updateMany({ where: { id: { in: ids } }, data: { status: 'listed' } });
    }

    async countEvents<T extends EventType>(types: T[], now: Date): Promise<{ type: T; count: number }[]> {
        if (types.length === 0) return [];
        const rows = await this.prisma.event.groupBy({
            by: ['type'],
            where: { type: { in: types }, createdAt: { gt: new Date(now.getTime() - DAY_MS) } },
            _count: true,
        });
        return types.flatMap((type) => {
            const count = rows.find((row) => row.type === type)?._count ?? 0;
            return count > 0 ? { type, count } : [];
        });
    }

    /** How full the warehouse is right now. The factory is calculated in memory, nothing is saved. */
    async getFill(userId: string, now: Date): Promise<{ used: number; total: number } | null> {
        const row = await this.prisma.factory.findUnique({ where: { userId }, include: factoryParts });
        if (!row) return null;
        const { state } = await this.history.settle(this.prisma, toState(row), now.getTime());
        return { used: countSlots(state.stacks), total: warehouseSlots(state) };
    }
}
