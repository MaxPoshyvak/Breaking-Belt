import {
    BASE_MULTIPLIERS,
    BELT_LEAD_MS,
    createStarterFactory,
    firstNeededSlot,
    keywordsOf,
    matchesKeywords,
    settle,
    settleBelt,
    type Catch,
    type KeywordMatches,
} from '@my-app/engine';
import type { EventType, FactoryState, FactoryView, PriceMultipliers } from '@my-app/types';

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

/**
 * The factory in the browser. Between two answers of the server it runs the same `settle`,
 * so the picture is what the server will calculate. Every answer of the server replaces it.
 */
export class FactoryStore {
    private snapshot: FactorySnapshot | null = null;
    private readonly listeners = new Set<() => void>();
    private readonly caught = new Map<number, Catch>();
    private next: Catch[] = [];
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
