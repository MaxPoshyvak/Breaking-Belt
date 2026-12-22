/** A box as the player sees it: where it stands and what it is. */
export interface Placed {
    /** `shelf`, `truck` or `market`. */
    zone: string;
    /** Boxes of the same kind can stand in for each other. */
    kind: string;
    /** Which box of the zone it is. */
    index: number;
    x: number;
    y: number;
}

export interface Flight {
    zone: string;
    index: number;
    from: { x: number; y: number };
    /** Clock time in milliseconds. */
    start: number;
}

export const FLIGHT_MS = 340;
const NEXT_AFTER_MS = 38;
/** The rest of a big load is just there. */
const MAX_FLIGHTS = 24;
const ARC = 26;

const last = (places: readonly Placed[], zone: string, kind: string) =>
    places.findLast((one) => one.zone === zone && one.kind === kind);

/**
 * Compares two pictures of the warehouse and says which boxes have to fly. A box that is new in a zone comes from
 * the zone that has lost one of the same kind, or else from `origin`, for example from the shelf that still looks full.
 */
export const findFlights = (
    before: readonly Placed[],
    after: readonly Placed[],
    start: number,
    origin: (kind: string, to: string) => { x: number; y: number } | null,
): Flight[] => {
    const count = (places: readonly Placed[]) => {
        const counts = new Map<string, number>();
        for (const { zone, kind } of places) counts.set(`${zone} ${kind}`, (counts.get(`${zone} ${kind}`) ?? 0) + 1);
        return counts;
    };
    const had = count(before);
    const has = count(after);
    const flights: Flight[] = [];
    const add = (zone: string, index: number, from: { x: number; y: number }) => {
        if (flights.length < MAX_FLIGHTS) flights.push({ zone, index, from, start: start + flights.length * NEXT_AFTER_MS });
    };
    for (const [key, amount] of has) {
        const [zone, kind] = key.split(' ') as [string, string];
        const more = amount - (had.get(key) ?? 0);
        if (more <= 0) continue;
        const from = ['truck', 'market', 'shelf'].find((other) => other !== zone && (had.get(`${other} ${kind}`) ?? 0) > (has.get(`${other} ${kind}`) ?? 0));
        const place = from ? last(before, from, kind) : origin(kind, zone);
        if (!place) continue;
        const arrived = after.filter((one) => one.zone === zone && one.kind === kind).slice(-more);
        for (const { index } of arrived) add(zone, index, place);
    }
    return flights;
};

/** Where a flying box is, or null when it has landed. Before its start it waits at the beginning. */
export const flightAt = ({ from, start }: Flight, to: { x: number; y: number }, clock: number) => {
    const share = Math.max(0, (clock - start) / FLIGHT_MS);
    if (share >= 1) return null;
    const eased = share * share * (3 - 2 * share);
    return {
        x: Math.round(from.x + (to.x - from.x) * eased),
        y: Math.round(from.y + (to.y - from.y) * eased - Math.sin(share * Math.PI) * ARC),
        hasStarted: share > 0,
    };
};
