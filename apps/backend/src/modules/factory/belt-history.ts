import { Injectable } from '@nestjs/common';
import { Prisma } from '@my-app/database';
import {
    areLinesStopped,
    firstNeededSlot,
    HISTORY_DAYS,
    isRare,
    keywordsOf,
    matchesKeywords,
    RARE_TYPES,
    settle,
    slotTime,
    type Catch,
    type KeywordMatches,
    type SettleBox,
    type SettleBoxes,
    type Settled,
} from '@my-app/engine';
import { beltMinuteBoxesSchema, type BeltMinuteBox, type FactoryLine, type FactoryState } from '@my-app/types';

const MINUTE_MS = 60_000;
/** Long absences are read in parts, so the memory stays small. */
const PART_MS = 6 * 60 * MINUTE_MS;

interface Minute {
    start: number;
    boxes: BeltMinuteBox[];
}

/** A sign for machines that no title has. */
const TITLE_END = '\u001f';
const NO_MATCHES: KeywordMatches = new Map();
const HAS_RARE = Prisma.join(
    RARE_TYPES.map((type) => Prisma.sql`"boxes" @> ${JSON.stringify([[type]])}::jsonb`),
    ' OR ',
);

const hasKeywords = ({ filter }: FactoryLine) => keywordsOf(filter).length > 0;

/** Brings a factory up to date with what was on the belt. */
@Injectable()
export class BeltHistory {
    async settle(tx: Prisma.TransactionClient, start: FactoryState, now: number): Promise<Settled> {
        const oldest = now - HISTORY_DAYS * 24 * 60 * MINUTE_MS;
        let state = start.settledAt < oldest ? { ...start, settledAt: oldest } : start;
        const catches: Catch[] = [];
        while (state.settledAt < now) {
            // Nothing ordinary fits any more. A week has only a few rare boxes, so the rest is one small part.
            const onlyRare = areLinesStopped(state);
            const until = onlyRare ? now : Math.min(now, state.settledAt + PART_MS);
            const minutes = await this.read(tx, firstNeededSlot(state, until), until, onlyRare);
            const matches = onlyRare ? NO_MATCHES : await this.findMatches(tx, state, minutes);
            const part = settle(state, this.pickUseful(state, minutes, matches), matches, until);
            state = part.state;
            catches.push(...part.catches);
        }
        return { state, catches };
    }

    private async read(tx: Prisma.TransactionClient, from: number, until: number, onlyRare: boolean): Promise<Minute[]> {
        const rows = await tx.$queryRaw<{ minute: Date; boxes: unknown }[]>`
            SELECT "minute", "boxes" FROM "BeltMinute"
            WHERE "minute" > ${new Date(from - MINUTE_MS)} AND "minute" <= ${new Date(until)}
            ${onlyRare ? Prisma.sql`AND (${HAS_RARE})` : Prisma.empty}`;
        return rows.map(({ minute, boxes }) => ({ start: minute.getTime(), boxes: beltMinuteBoxesSchema.parse(boxes) }));
    }

    /**
     * When every line waits for keywords, most boxes match none. `settle` treats a missing box as an empty slot,
     * so there is no need to carry them.
     */
    private pickUseful(state: FactoryState, minutes: Minute[], matches: KeywordMatches): SettleBoxes {
        const takesAll = !state.lines.every(hasKeywords);
        const found = new Set([...matches.values()].flatMap((ids) => [...ids]));
        const boxes = new Map<number, SettleBox>();
        for (const { start, boxes: stored } of minutes) {
            for (const [slot, type, eventId] of stored) {
                if (takesAll || found.has(eventId) || isRare(type)) {
                    boxes.set(slotTime({ minute: start, slot }), { type, eventId });
                }
            }
        }
        return boxes;
    }

    /**
     * Titles are compared here and not in SQL: the browser uses the same function, and it is several times faster.
     * They come as one long text, because most of the time it is enough to see that no keyword is in it.
     */
    private async findMatches(
        tx: Prisma.TransactionClient,
        state: FactoryState,
        minutes: Minute[],
    ): Promise<KeywordMatches> {
        const lines = state.lines.filter(hasKeywords);
        let first = Infinity;
        let last = 0;
        for (const { boxes } of minutes) {
            for (const [, , eventId] of boxes) {
                if (eventId < first) first = eventId;
                if (eventId > last) last = eventId;
            }
        }
        if (lines.length === 0 || last === 0) return NO_MATCHES;

        const [found] = await tx.$queryRaw<{ ids: string | null; titles: string | null }[]>`
            SELECT string_agg("id"::text, ${TITLE_END}) AS "ids", string_agg("title", ${TITLE_END}) AS "titles"
            FROM "Event" WHERE "id" BETWEEN ${first} AND ${last}`;
        const keywords = [...new Set(lines.flatMap(({ filter }) => keywordsOf(filter)))];
        if (!found?.ids || !found.titles || !matchesKeywords(found.titles, keywords)) return NO_MATCHES;
        const ids = found.ids.split(TITLE_END).map(Number);
        const titles = found.titles.split(TITLE_END);
        return new Map(
            lines.map(({ position, filter }) => [
                position,
                new Set(ids.filter((_, index) => matchesKeywords(titles[index] ?? '', keywordsOf(filter)))),
            ]),
        );
    }
}
