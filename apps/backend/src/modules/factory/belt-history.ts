import { Injectable } from '@nestjs/common';
import type { Prisma } from '@my-app/database';
import {
    firstNeededSlot,
    HISTORY_DAYS,
    keywordsOf,
    matchesKeywords,
    settle,
    slotTime,
    typesOf,
    type KeywordMatches,
    type SettleBox,
    type SettleBoxes,
} from '@my-app/engine';
import { beltMinuteBoxesSchema, type FactoryState } from '@my-app/types';

const MINUTE_MS = 60_000;
/** Long absences are read in parts, so the memory stays small. */
const PART_MS = 6 * 60 * MINUTE_MS;

/** Brings a factory up to date with what was on the belt. */
@Injectable()
export class BeltHistory {
    async settle(tx: Prisma.TransactionClient, start: FactoryState, now: number): Promise<FactoryState> {
        const oldest = now - HISTORY_DAYS * 24 * 60 * MINUTE_MS;
        let state = start.settledAt < oldest ? { ...start, settledAt: oldest } : start;
        while (state.settledAt < now) {
            const until = Math.min(now, state.settledAt + PART_MS);
            const boxes = await this.read(tx, firstNeededSlot(state, until), until);
            state = settle(state, boxes, await this.findMatches(tx, state, boxes), until).state;
        }
        return state;
    }

    private async read(tx: Prisma.TransactionClient, from: number, until: number): Promise<SettleBoxes> {
        const minutes = await tx.beltMinute.findMany({
            where: { minute: { gt: new Date(from - MINUTE_MS), lte: new Date(until) } },
        });
        const boxes = new Map<number, SettleBox>();
        for (const { minute, boxes: stored } of minutes) {
            for (const [slot, type, eventId] of beltMinuteBoxesSchema.parse(stored)) {
                boxes.set(slotTime({ minute: minute.getTime(), slot }), { type, eventId });
            }
        }
        return boxes;
    }

    /**
     * Titles are compared here and not in SQL: the browser uses the same function,
     * and the rules for upper and lower case depend on how the database was set up.
     */
    private async findMatches(
        tx: Prisma.TransactionClient,
        state: FactoryState,
        boxes: SettleBoxes,
    ): Promise<KeywordMatches> {
        const lines = state.lines.filter(({ filter }) => keywordsOf(filter).length > 0);
        if (lines.length === 0) return new Map();
        const types = new Set<string>(lines.flatMap(({ filter }) => typesOf(filter)));
        const ids = [...boxes.values()].filter(({ type }) => types.has(type)).map(({ eventId }) => eventId);
        const events = await tx.$queryRaw<{ id: number; title: string }[]>`
            SELECT "id", "title" FROM "Event" WHERE "id" = ANY(${ids}::int[])`;
        return new Map(
            lines.map(({ position, filter }) => [
                position,
                new Set(events.filter(({ title }) => matchesKeywords(title, keywordsOf(filter))).map(({ id }) => id)),
            ]),
        );
    }
}
