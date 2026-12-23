import type { FactoryState, SafeItem } from '@my-app/types';
import { GameError } from './game-error';
import { hasSafePlace } from './warehouse';

/** A box from the safe goes on the wall. It brings no money there, and its place in the safe is free again. */
export const hangUp = (state: FactoryState, eventId: number): FactoryState => {
    if (!state.safe.some((item) => item.eventId === eventId)) throw new GameError('NOT_IN_SAFE');
    return { ...state, safe: state.safe.filter((item) => item.eventId !== eventId) };
};

/** Back to the safe, and from there it can be sold. */
export const takeDown = (state: FactoryState, item: SafeItem): FactoryState => {
    if (!hasSafePlace(state)) throw new GameError('SAFE_FULL');
    return { ...state, safe: [...state.safe, item].sort((a, b) => a.caughtAt - b.caughtAt || a.eventId - b.eventId) };
};
