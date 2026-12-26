import {
    BASE_MULTIPLIERS,
    BELT_LEAD_MS,
    createStarterFactory,
    feedByHand,
    firstNeededSlot,
    packByHand,
    keywordsOf,
    matchesKeywords,
    settle,
    settleBelt,
    type Catch,
    type KeywordMatches,
    type Step,
} from '@my-app/engine';
import type { EventType, FactoryState, FactoryView, MachinePlace, PackKey, PriceMultipliers } from '@my-app/types';

/** The part of the belt that the factory needs. */
export interface BeltSource {
    now: (clock: number) => number | null;
    readonly knownUntil: number | null;
    bySlot: () => ReadonlyMap<number, { type: EventType; eventId: number; title: string }>;
    forgetBefore: (slotAt: number) => void;
}

export interface FactorySnapshot extends FactoryView {
    /** False while the guest has done nothing yet: the server does not know this factory. */
    isSaved: boolean;
}

/** Boxes this old have left the screen on every line. */
const KEEP_MS = 3 * 60_000;
/** Products made by hand leave one after another, so each of them is seen. */
const HAND_GAP_MS = 1_200;

/** A product or a pack that the player has finished by hand. The first step is its machine, the rest come after it. */
export interface HandMade {
    /** Differs from every belt slot, which is a whole number of seconds. */
    key: number;
    /** When it comes out, in belt time. */
    at: number;
    steps: readonly Step[];
}

/**
 * The factory in the browser. Between two answers of the server it runs the same `settle`,
 * so the picture is what the server will calculate. Every answer of the server replaces it.
 */
export class FactoryStore {
    private snapshot: FactorySnapshot | null = null;
    private readonly listeners = new Set<() => void>();
    private readonly caught = new Map<number, Catch>();
    private next: Catch[] = [];
    /** Made while the window of the combiner is open, so nobody can see them come out yet. */
    private held: (readonly Step[])[] = [];
    private released: HandMade[] = [];
    /** Belt time when a new guest saw the factory for the first time. */
    openedAt: number | null = null;

    constructor(private readonly belt: BeltSource) {}

    getSnapshot = (): FactorySnapshot | null => this.snapshot;

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    /** What the arms took in the last minutes, by belt slot. */
    get catches(): ReadonlyMap<number, Catch> {
        return this.caught;
    }

    /** What the arms will take if nothing changes, soonest first. */
    get upcoming(): readonly Catch[] {
        return this.next;
    }

    /** The products made by hand that have left their combiner or are about to. */
    get handMade(): readonly HandMade[] {
        return this.released;
    }

    /**
     * Looks what one thing put into a machine by hand will do, before the server is asked. The answer is called once the
     * server has agreed. A product or a pack then waits for `releaseHandMade`.
     */
    prepareFeed(place: MachinePlace, part: 0 | 1, clock: number): () => void {
        return this.prepare(clock, (factory, now) => feedByHand(factory, place, part, now).steps);
    }

    preparePack(place: MachinePlace, goods: PackKey, clock: number): () => void {
        return this.prepare(clock, (factory) => packByHand(factory, place, goods).steps);
    }

    private prepare(clock: number, look: (factory: FactoryState, now: number) => readonly Step[]): () => void {
        const now = this.belt.now(clock);
        if (now === null || !this.snapshot) return () => {};
        try {
            const steps = look(this.snapshot.factory, Math.floor(now));
            return () => {
                const did = steps[0]?.did;
                if (did === 'combine' || did === 'pack') this.held.push(steps);
            };
        } catch {
            // The server will say what is wrong.
            return () => {};
        }
    }

    /** The window is closed: what was made can ride out. */
    releaseHandMade(clock: number) {
        const now = this.belt.now(clock);
        if (now === null || this.held.length === 0) return;
        const first = Math.floor(now);
        this.released.push(...this.held.map((steps, index) => ({ key: first + index * HAND_GAP_MS + 0.5, at: first + index * HAND_GAP_MS, steps })));
        this.held = [];
    }

    /** Shows the starter factory to somebody new. False while the belt is not known yet. */
    openStarter(clock: number): boolean {
        const now = this.belt.now(clock);
        if (now === null) return false;
        this.openedAt = Math.floor(now);
        this.set({
            factory: createStarterFactory(this.openedAt),
            multipliers: this.snapshot?.multipliers ?? BASE_MULTIPLIERS,
            safeDetails: [],
            away: null,
            isSaved: false,
        });
        this.advance(clock);
        return true;
    }

    /** An answer that is older than the last one changes nothing. */
    applyServer(view: FactoryView, clock: number) {
        if (this.snapshot?.isSaved && view.factory.settledAt < this.serverTime) return;
        this.serverTime = view.factory.settledAt;
        this.set({ ...view, isSaved: true });
        this.advance(clock);
    }
    private serverTime = 0;

    setPrices(multipliers: PriceMultipliers) {
        if (this.snapshot && !this.snapshot.isSaved) this.set({ ...this.snapshot, multipliers });
    }

    /** Brings the factory to the present. Call it at every belt slot and whenever the belt has changed. */
    advance(clock: number) {
        const now = this.belt.now(clock);
        const { knownUntil } = this.belt;
        if (now === null || knownUntil === null || !this.snapshot) return;
        const { factory } = this.snapshot;
        const boxes = this.belt.bySlot();
        const matches = this.findMatches(factory, boxes);

        // Never past a slot that has not come yet: it would count as empty.
        const until = Math.floor(Math.min(now, knownUntil));
        const { state, catches } = settle(factory, boxes, matches, until);
        for (const one of catches) this.caught.set(one.slotAt, one);
        this.next = settleBelt(state, boxes, matches, Math.min(state.settledAt + BELT_LEAD_MS, knownUntil)).catches;

        for (const slotAt of this.caught.keys()) if (slotAt < now - KEEP_MS) this.caught.delete(slotAt);
        this.released = this.released.filter(({ at }) => at >= now - KEEP_MS);
        this.belt.forgetBefore(Math.min(firstNeededSlot(state, until), now - KEEP_MS));
        if (state !== factory) this.set({ ...this.snapshot, factory: state });
    }

    private findMatches({ lines }: FactoryState, boxes: ReturnType<BeltSource['bySlot']>): KeywordMatches {
        return new Map(
            lines
                .filter(({ filter }) => keywordsOf(filter).length > 0)
                .map(({ position, filter }) => {
                    const found = [...boxes.values()].filter(({ title }) => matchesKeywords(title, keywordsOf(filter)));
                    return [position, new Set(found.map(({ eventId }) => eventId))];
                }),
        );
    }

    private set(snapshot: FactorySnapshot) {
        this.snapshot = snapshot;
        for (const listener of this.listeners) listener();
    }
}
