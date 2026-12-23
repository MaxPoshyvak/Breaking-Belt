import {
    EVENT_TYPES,
    type EventType,
    type GoodsType,
    type OrderKind,
    type PriceMultipliers,
    type ProductType,
    type SaleVia,
    type Stack,
} from '@my-app/types';
import {
    BASE_PRICE_CENTS,
    EXPECTED_PER_DAY,
    FIXED_PRICE_TYPES,
    PACKER,
    PAY_PERCENT,
    PRICE_CHANGE,
    RECIPES,
    SCANNER,
    type RecipePart,
} from './balance';
import { isRare } from './filter';
import { isProduct } from './machines';
import type { Goods } from './travel';

export type Buyer = SaleVia | OrderKind;

/** A multiplier of 1000 means the base price. */
const ONE = 1000;
export const BASE_MULTIPLIERS = Object.fromEntries(EVENT_TYPES.map((type) => [type, ONE])) as PriceMultipliers;

/** Cents of the boxes from the belt that are inside, times `ONE`. The multipliers of recipes are not counted yet. */
const boxesInside = (type: GoodsType, multipliers: PriceMultipliers): number => {
    if (!isProduct(type)) return BASE_PRICE_CENTS[type] * multipliers[type];
    const parts: readonly RecipePart[] = RECIPES[type].parts;
    return parts.reduce((sum, part) => sum + part.count * boxesInside(part.type, multipliers), 0);
};

/** What a stack brings, in whole cents. Rounded down once per stack. */
export const stackValue = ({ type, scanned, packed, count }: Stack, multipliers: PriceMultipliers, buyer: Buyer): number => {
    const recipePercent = isProduct(type) ? RECIPES[type].pricePercent : 100;
    const scanPercent = scanned ? SCANNER.pricePercent : 100;
    const packPercent = packed ? PACKER.boxes * PACKER.pricePercent : 100;
    // A full warehouse of the dearest packs does not fit into an exact ordinary number.
    const exact = [count, boxesInside(type, multipliers), recipePercent, scanPercent, packPercent, PAY_PERCENT[buyer]].reduce(
        (product, factor) => product * BigInt(factor),
        1n,
    );
    return Number(exact / BigInt(ONE * 100 ** 4));
};

export interface PriceStep {
    /** `boxes`: what everything inside costs as it came from the belt. The rest are machines. */
    from: 'boxes' | 'combiner' | 'scanner' | 'packer';
    /** What this step has added. All steps together are the price of one such thing by truck. */
    cents: number;
}

/** How the price of one thing has grown on its way through the machines. A box that has met none has one step. */
export const priceSteps = (goods: Goods, multipliers: PriceMultipliers): PriceStep[] => {
    const { type, scanned, packed } = goods;
    const plain = { type, scanned: false, packed: false, count: packed ? PACKER.boxes : 1 };
    const sold = (stack: Stack) => stackValue(stack, multipliers, 'truck');
    const boxes = isProduct(type) ? Math.floor((boxesInside(type, multipliers) * plain.count) / ONE) : sold(plain);
    const prices: [PriceStep['from'], number][] = [['boxes', boxes]];
    if (isProduct(type)) prices.push(['combiner', sold(plain)]);
    if (scanned) prices.push(['scanner', sold({ ...plain, scanned })]);
    if (packed) prices.push(['packer', sold({ ...goods, count: 1 })]);
    return prices.map(([from, price], index) => ({ from, cents: price - (prices[index - 1]?.[1] ?? 0) }));
};

/** What the parts of one product would bring if they were sold as they are. */
export const partsValue = (product: ProductType, multipliers: PriceMultipliers): number =>
    Math.floor(boxesInside(product, multipliers) / ONE);

export const totalValue = (stacks: readonly Stack[], multipliers: PriceMultipliers, buyer: Buyer): number =>
    stacks.reduce((sum, stack) => sum + stackValue(stack, multipliers, buyer), 0);

/** Days of counters that decide the price of a type. */
export const priceDays = (type: EventType): number => (isRare(type) ? PRICE_CHANGE.rareDays : PRICE_CHANGE.commonDays);
/** Common types look at the last day, rare ones at their whole period. */
export const comparedDays = (type: EventType): number => (isRare(type) ? PRICE_CHANGE.rareDays : 1);

/** The multiplier for the next day: rarer than expected is dearer, but it never jumps. */
export const nextMultiplier = (type: EventType, happened: number, knownDays: number, previous: number): number => {
    if (FIXED_PRICE_TYPES.includes(type) || knownDays < priceDays(type)) return ONE;
    const expected = EXPECTED_PER_DAY[type] * comparedDays(type);
    const target = ONE * Math.sqrt(expected / Math.max(happened, Number.MIN_VALUE));
    const step = (previous * PRICE_CHANGE.maxStepPercent) / 100;
    const limited = Math.min(Math.max(target, previous - step), previous + step);
    return Math.round(Math.min(Math.max(limited, PRICE_CHANGE.min), PRICE_CHANGE.max));
};
