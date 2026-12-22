import type { EventType, PriceMultipliers, Stack } from '@my-app/types';
import { AWAY_MINUTES } from './balance';
import { isRare } from './filter';
import { totalValue } from './prices';
import type { Catch } from './settle';
import { changeStack } from './warehouse';

const MINUTE_MS = 60_000;

export interface AwaySummary {
    /** Every box the arms took, also the ones that still wait for the packer. */
    caught: number;
    /** What the new boxes in the warehouse and in the safe would bring by truck. */
    valueCents: number;
    rare: { eventId: number; type: EventType }[];
}

export const wasAway = (lastSeenAt: number, now: number): boolean => now - lastSeenAt >= AWAY_MINUTES * MINUTE_MS;

/** What to tell the player who has been away. Null when the arms took nothing. */
export const summarizeCatches = (catches: readonly Catch[], multipliers: PriceMultipliers): AwaySummary | null => {
    if (catches.length === 0) return null;
    const gained = catches
        .filter(({ to }) => to !== 'buffer')
        .reduce((stacks, { type, to }) => changeStack(stacks, { type, packed: to === 'pack', count: 1 }), [] as Stack[]);
    return {
        caught: catches.length,
        valueCents: totalValue(gained, multipliers, 'truck'),
        rare: catches.filter(({ type }) => isRare(type)).map(({ eventId, type }) => ({ eventId, type })),
    };
};
