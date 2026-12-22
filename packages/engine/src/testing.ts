import type { EventType, FactoryLine, FactoryState, LineFilter } from '@my-app/types';
import { SLOT_MS } from './belt';
import { createStarterFactory } from './build';
import type { SettleBox } from './settle';

/** Shared by the tests of the engine. Not a part of the package. */
export const START = Date.UTC(2026, 11, 22, 12);

export const makeLine = (position: number, filter: LineFilter, extra: Partial<FactoryLine> = {}): FactoryLine => ({
    position,
    armLevel: 1,
    filterLevel: 3,
    filter,
    armReadyAt: START,
    packBuffer: {},
    ...extra,
});

export const makeFactory = (extra: Partial<FactoryState> = {}): FactoryState => ({
    ...createStarterFactory(START),
    stacks: [],
    ...extra,
});

/** One box in every slot from `from` on. A null leaves the slot empty. */
export const makeBelt = (types: readonly (EventType | null)[], from = START): Map<number, SettleBox> => {
    const boxes = new Map<number, SettleBox>();
    types.forEach((type, index) => {
        if (type) boxes.set(from + index * SLOT_MS, { type, eventId: index + 1 });
    });
    return boxes;
};

export const createRandom = (seed: number) => () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
};
