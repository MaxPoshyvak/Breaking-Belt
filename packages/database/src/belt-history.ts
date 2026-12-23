import {
    areLinesStopped,
    BeltPart,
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
    type SettleBoxes,
    type Settled,
    typesOf,
} from '@my-app/engine';
import { beltMinuteBoxesSchema, EVENT_TYPES, type BeltMinuteBox, type EventType, type FactoryLine, type FactoryState } from '@my-app/types';
import { Prisma } from '@prisma/client';

const MINUTE_MS = 60_000;
/** Long absences are read in parts, so the memory stays small. */
const PART_MS = 6 * 60 * MINUTE_MS;

interface Part {
    until: number;
    boxes: SettleBoxes;
    matches: KeywordMatches;
}

/** A sign for machines that no title has. */
const TITLE_END = '\u001f';
const NO_MATCHES: KeywordMatches = new Map();
const HAS_RARE = Prisma.join(
    RARE_TYPES.map((type) => Prisma.sql`"boxes" @> ${JSON.stringify([[type]])}::jsonb`),
    ' OR ',
);

const hasKeywords = ({ filter }: FactoryLine) => keywordsOf(filter).length > 0;

const TYPES: ReadonlySet<unknown> = new Set(EVENT_TYPES);
const isStoredBox = (box: unknown): box is BeltMinuteBox =>
    Array.isArray(box) && Number.isInteger(box[0]) && TYPES.has(box[1]) && Number.isInteger(box[2]);

/** A week has 600,000 boxes, and Zod needs several times longer for them. Only our own worker writes them. */
const readBoxes = (text: string): BeltMinuteBox[] => {
    const boxes: unknown = JSON.parse(text);
    // The strict schema says what is wrong.
    return Array.isArray(boxes) && boxes.every(isStoredBox) ? boxes : beltMinuteBoxesSchema.parse(boxes);
};

/** Brings a factory up to date with what was on the belt. Saves nothing: the caller decides. */
export class BeltHistory {
    async settle(tx: Prisma.TransactionClient, start: FactoryState, now: number): Promise<Settled> {
        const oldest = now - HISTORY_DAYS * 24 * 60 * MINUTE_MS;
        let state = start.settledAt < oldest ? { ...start, settledAt: oldest } : start;
        const catches: Catch[] = [];
        /** The next part. The database reads it while this one is being counted. */
        let ahead: Promise<Part> | null = null;
        while (state.settledAt < now) {
            // Nothing ordinary fits any more. A week has only a few rare boxes, so the rest is one small part.
            const onlyRare = areLinesStopped(state);
            const part: Part = onlyRare || !ahead ? await this.load(tx, state, now, onlyRare) : await ahead;
            ahead = part.until < now && !onlyRare ? this.load(tx, { ...state, settledAt: part.until }, now, false) : null;
            // If the factory stops, nobody waits for it any more, and an error there would have no owner.
            ahead?.catch(() => {});
            const settled = settle(state, part.boxes, part.matches, part.until);
            state = settled.state;
            catches.push(...settled.catches);
        }
        return { state, catches };
    }

    /** Everything `settle` needs for the next hours. */
    private async load(tx: Prisma.TransactionClient, state: FactoryState, now: number, onlyRare: boolean): Promise<Part> {
        const until = onlyRare ? now : Math.min(now, state.settledAt + PART_MS);
        const from = firstNeededSlot(state, until);
        const boxes = new BeltPart(from, until);
        let first = Infinity;
        let last = 0;
        for (const { minute, slotSeconds, text } of await this.read(tx, from, until, onlyRare)) {
            for (const [slot, type, eventId] of readBoxes(text)) {
                boxes.set(slotTime({ minute: minute.getTime(), slot }, slotSeconds), type, eventId);
                if (eventId < first) first = eventId;
                if (eventId > last) last = eventId;
            }
        }
        if (onlyRare || last === 0) return { until, boxes, matches: NO_MATCHES };

        const matches = await this.findMatches(tx, state, first, last);
        // `settle` treats a missing box as an empty slot, so there is no need to carry the boxes that no line lets through.
        // With keywords these are nearly all of them.
        const free = new Set<EventType>(state.lines.filter((line) => !hasKeywords(line)).flatMap(({ filter }) => typesOf(filter)));
        const found = new Set([...matches.values()].flatMap((ids) => [...ids]));
        boxes.keep((type, eventId) => free.has(type) || isRare(type) || found.has(eventId));
        return { until, boxes, matches };
    }

    private read(tx: Prisma.TransactionClient, from: number, until: number, onlyRare: boolean) {
        return tx.$queryRaw<{ minute: Date; slotSeconds: number; text: string }[]>`
            SELECT "minute", "slotSeconds", "boxes"::text AS "text" FROM "BeltMinute"
            WHERE "minute" > ${new Date(from - MINUTE_MS)} AND "minute" <= ${new Date(until)}
            ${onlyRare ? Prisma.sql`AND (${HAS_RARE})` : Prisma.empty}`;
    }

    /**
     * Titles are compared here and not in SQL: the browser uses the same function, and it is several times faster.
     * They come as one long text, because most of the time it is enough to see that no keyword is in it.
     */
    private async findMatches(
        tx: Prisma.TransactionClient,
        state: FactoryState,
        first: number,
        last: number,
    ): Promise<KeywordMatches> {
        const lines = state.lines.filter(hasKeywords);
        if (lines.length === 0) return NO_MATCHES;

        const types = Prisma.join([...new Set<string>(lines.flatMap(({ filter }) => typesOf(filter)))]);
        const from = Prisma.sql`FROM "Event" WHERE "id" BETWEEN ${first} AND ${last} AND "type" IN (${types})`;
        const [all] = await tx.$queryRaw<{ titles: string | null }[]>`
            SELECT string_agg("title", ${TITLE_END}) AS "titles" ${from}`;
        const keywords = [...new Set(lines.flatMap(({ filter }) => keywordsOf(filter)))];
        if (!all?.titles || !matchesKeywords(all.titles, keywords)) return NO_MATCHES;
        const events = await tx.$queryRaw<{ id: number; title: string }[]>`SELECT "id", "title" ${from}`;
        return new Map(
            lines.map(({ position, filter }) => [
                position,
                new Set(events.filter(({ title }) => matchesKeywords(title, keywordsOf(filter))).map(({ id }) => id)),
            ]),
        );
    }
}
