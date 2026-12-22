'use client';

import { isRare, isTruckHere, PAY_PERCENT, SAFE_PLACES, truckSlots } from '@my-app/engine';
import { EVENT_TYPES, type FactoryState } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { countIn, loadSlots, takeOut, type Load } from '@/features/sell-boxes';
import { BAY_BOXES, MARKET_BOXES, TRUCK_BOXES, type BoxRef, type WarehouseModel } from '../lib/createWarehouseScene';

const repeat = (count: number, box: BoxRef): BoxRef[] => Array.from({ length: count }, () => box);

/** Boxes that are laid out for a sale, the ones from the safe first. */
const laidOut = (from: 'truck' | 'market', factory: FactoryState, load: Load, places: number): BoxRef[] =>
    [
        ...factory.safe
            .filter(({ eventId }) => load.safeEventIds.includes(eventId))
            .map(({ eventId, type }): BoxRef => ({ from, type, packed: false, eventId })),
        ...load.stacks.flatMap(({ type, packed, count }) => repeat(count, { from, type, packed })),
    ].slice(0, places);

/** Splits the stock between the shelves, the truck and the counter, and writes the signs. */
export const useWarehouseModel = (factory: FactoryState, truck: Load, market: Load): WarehouseModel => {
    const t = useTranslations('warehouse');
    const tType = useTranslations('eventType');
    const left = takeOut(takeOut(factory, truck), market);
    const onCounter = loadSlots(market);
    return {
        shelves: EVENT_TYPES.map((type) => {
            const packs = countIn(left.stacks, { type, packed: true });
            const singles = countIn(left.stacks, { type, packed: false });
            // Rare boxes live in the safe. They need a bay only when the safe was full.
            if (isRare(type) && countIn(factory.stacks, { type, packed: false }) === 0) {
                return { label: '', count: '', boxes: [] };
            }
            const boxes = [
                ...repeat(Math.min(packs, BAY_BOXES), { from: 'shelf', type, packed: true }),
                ...repeat(Math.min(singles, BAY_BOXES), { from: 'shelf', type, packed: false }),
            ];
            return { label: tType(type), count: String(packs + singles), boxes: boxes.slice(0, BAY_BOXES) };
        }),
        safe: { label: `${t('safe')} ${left.safe.length}/${SAFE_PLACES}`, isFull: left.safe.length > 0 },
        upgradesLabel: t('upgrades'),
        market: {
            label: onCounter > 0 ? `${t('market')} ${onCounter}` : t('market'),
            offer: t('marketOffer', { percent: PAY_PERCENT.black_market }),
            boxes: laidOut('market', factory, market, MARKET_BOXES),
        },
        truck: {
            label: `${t('truck')} ${loadSlots(truck)}/${truckSlots(factory)}`,
            isHere: isTruckHere(factory, factory.settledAt),
            boxes: laidOut('truck', factory, truck, TRUCK_BOXES),
        },
    };
};
