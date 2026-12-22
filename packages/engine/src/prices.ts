import { EVENT_TYPES, type EventType, type PriceMultipliers, type SaleVia, type Stack } from '@my-app/types';
import { BASE_PRICE_CENTS, EXPECTED_PER_DAY, PACKER, PAY_PERCENT, PRICE_CHANGE } from './balance';
import { isRare } from './filter';

/** A multiplier of 1000 means the base price. */
const ONE = 1000;
export const BASE_MULTIPLIERS = Object.fromEntries(EVENT_TYPES.map((type) => [type, ONE])) as PriceMultipliers;

/** What a stack brings, in whole cents. Rounded down once per stack. */
export const stackValue = ({ type, packed, count }: Stack, multipliers: PriceMultipliers, via: SaleVia): number => {
    const packPercent = packed ? PACKER.boxes * PACKER.pricePercent : 100;
    const exact = count * BASE_PRICE_CENTS[type] * multipliers[type] * packPercent * PAY_PERCENT[via];
    return Math.floor(exact / (ONE * 100 * 100));
};

export const totalValue = (stacks: readonly Stack[], multipliers: PriceMultipliers, via: SaleVia): number =>
    stacks.reduce((sum, stack) => sum + stackValue(stack, multipliers, via), 0);

/** Days of counters that decide the price of a type. */
export const priceDays = (type: EventType): number => (isRare(type) ? PRICE_CHANGE.rareDays : PRICE_CHANGE.commonDays);
/** Common types look at the last day, rare ones at their whole period. */
export const comparedDays = (type: EventType): number => (isRare(type) ? PRICE_CHANGE.rareDays : 1);

/** The multiplier for the next day: rarer than expected is dearer, but it never jumps. */
export const nextMultiplier = (type: EventType, happened: number, knownDays: number, previous: number): number => {
    if (knownDays < priceDays(type)) return ONE;
    const expected = EXPECTED_PER_DAY[type] * comparedDays(type);
    const target = ONE * Math.sqrt(expected / Math.max(happened, Number.MIN_VALUE));
    const step = (previous * PRICE_CHANGE.maxStepPercent) / 100;
    const limited = Math.min(Math.max(target, previous - step), previous + step);
    return Math.round(Math.min(Math.max(limited, PRICE_CHANGE.min), PRICE_CHANGE.max));
};
