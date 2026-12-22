import type { FactoryState, PriceMultipliers, SaleRequest, SaleVia, Stack } from '@my-app/types';
import { TRUCK } from './balance';
import { GameError } from './game-error';
import { withoutOrdered } from './orders';
import { stackValue, totalValue } from './prices';
import { changeStack, countSlots, isSameStack, truckSlots } from './warehouse';

const MINUTE_MS = 60_000;

export const isTruckHere = (state: FactoryState, now: number): boolean => now >= state.truckReadyAt;

/** The most valuable boxes that fit. What the open orders ask for stays in the warehouse. The black market has no limit, so it takes everything. */
export const pickBest = (state: FactoryState, multipliers: PriceMultipliers, via: SaleVia): Stack[] => {
    if (via === 'black_market') return state.stacks;
    let left = truckSlots(state);
    const priceOf = (stack: Stack) => stackValue({ ...stack, count: 1 }, multipliers, via);
    return withoutOrdered(state)
        .sort((a, b) => priceOf(b) - priceOf(a))
        .map((stack) => {
            const count = Math.min(stack.count, left);
            left -= count;
            return { ...stack, count };
        })
        .filter(({ count }) => count > 0);
};

/** A box from the safe is sold like any other. It takes one place in the truck. */
const safeStacks = (state: FactoryState, safeEventIds: readonly number[]): Stack[] =>
    safeEventIds.map((eventId) => {
        const item = state.safe.find((one) => one.eventId === eventId);
        if (!item) throw new GameError('NOT_ENOUGH_STOCK');
        return { type: item.type, scanned: false, packed: false, count: 1 };
    });

const mergeStacks = (stacks: readonly Stack[]): Stack[] => stacks.reduce(changeStack, [] as Stack[]);

export const sell = (
    state: FactoryState,
    { via, stacks, safeEventIds = [] }: SaleRequest,
    multipliers: PriceMultipliers,
    now: number,
): FactoryState => {
    const chosen = stacks === 'best' ? pickBest(state, multipliers, via) : mergeStacks(stacks.map((stack) => ({ ...stack, scanned: stack.scanned ?? false })));
    const rare = safeStacks(state, [...new Set(safeEventIds)]);
    if (chosen.length + rare.length === 0) throw new GameError('NOTHING_TO_SELL');
    for (const stack of chosen) {
        const inStock = state.stacks.find((one) => isSameStack(one, stack))?.count ?? 0;
        if (inStock < stack.count) throw new GameError('NOT_ENOUGH_STOCK');
    }
    if (via === 'truck') {
        if (!isTruckHere(state, now)) throw new GameError('TRUCK_AWAY');
        if (countSlots([...chosen, ...rare]) > truckSlots(state)) throw new GameError('TRUCK_TOO_SMALL');
    }
    return {
        ...state,
        moneyCents: state.moneyCents + totalValue([...chosen, ...rare], multipliers, via),
        truckReadyAt: via === 'truck' ? now + TRUCK.returnMinutes * MINUTE_MS : state.truckReadyAt,
        stacks: chosen.reduce((rest, stack) => changeStack(rest, { ...stack, count: -stack.count }), state.stacks),
        safe: state.safe.filter(({ eventId }) => !safeEventIds.includes(eventId)),
    };
};
