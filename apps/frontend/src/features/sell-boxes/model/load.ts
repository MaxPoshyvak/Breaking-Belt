import { changeStack, countSlots, isSameStack } from '@my-app/engine';
import type { FactoryState, Stack } from '@my-app/types';

/** Boxes chosen for a sale. Nothing is sent to the server before the player presses the button. */
export interface Load {
    stacks: Stack[];
    safeEventIds: number[];
}

export const EMPTY_LOAD: Load = { stacks: [], safeEventIds: [] };

type Kind = Omit<Stack, 'count'>;

/** Only what makes a kind: a box from the scene knows more. */
const kindOf = ({ type, scanned, packed }: Kind): Kind => ({ type, scanned, packed });

export const countIn = (stacks: readonly Stack[], kind: Kind): number =>
    stacks.find((stack) => isSameStack(stack, kind))?.count ?? 0;

export const loadSlots = ({ stacks, safeEventIds }: Load): number => countSlots(stacks) + safeEventIds.length;

/** Chosen boxes as stacks, the ones from the safe too. */
export const loadStacks = ({ stacks, safeEventIds }: Load, { safe }: FactoryState): Stack[] => [
    ...stacks,
    ...safe
        .filter(({ eventId }) => safeEventIds.includes(eventId))
        .map(({ type }) => ({ type, scanned: false, packed: false, count: 1 })),
];

/** Chooses `count` boxes of a kind, as far as the stock and the free places allow. */
export const setCount = (load: Load, factory: FactoryState, kind: Kind, count: number, places: number): Load => {
    const now = countIn(load.stacks, kind);
    const free = places - loadSlots(load) + now;
    const next = Math.max(0, Math.min(count, countIn(factory.stacks, kind), free));
    return { ...load, stacks: changeStack(load.stacks, { ...kindOf(kind), count: next - now }) };
};

export const setSafeItem = (load: Load, eventId: number, isChosen: boolean, places: number): Load => {
    const others = load.safeEventIds.filter((id) => id !== eventId);
    const canTake = isChosen && loadSlots({ ...load, safeEventIds: others }) < places;
    return { ...load, safeEventIds: canTake ? [...others, eventId] : others };
};

/** Drops what is not in stock any more, for example after a sale in another tab. */
export const keepInStock = (load: Load, factory: FactoryState): Load => ({
    stacks: load.stacks
        .map((stack) => ({ ...stack, count: Math.min(stack.count, countIn(factory.stacks, stack)) }))
        .filter(({ count }) => count > 0),
    safeEventIds: load.safeEventIds.filter((id) => factory.safe.some(({ eventId }) => eventId === id)),
});

/** The factory without the boxes that are already chosen for another way of selling. */
export const takeOut = (factory: FactoryState, { stacks, safeEventIds }: Load): FactoryState => ({
    ...factory,
    stacks: stacks.reduce((rest, stack) => changeStack(rest, { ...stack, count: -stack.count }), factory.stacks),
    safe: factory.safe.filter(({ eventId }) => !safeEventIds.includes(eventId)),
});
