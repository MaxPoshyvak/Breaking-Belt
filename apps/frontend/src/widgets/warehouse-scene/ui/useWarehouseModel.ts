'use client';

import { isTruckHere, PAY_PERCENT, SAFE_PLACES, truckSlots } from '@my-app/engine';
import { EVENT_TYPES, type FactoryState } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { countIn, loadSlots, type Load } from '@/features/sell-boxes';
import { SHELF_BOXES, TRUCK_BOXES, type BoxRef, type WarehouseModel } from '../lib/createWarehouseScene';

const repeat = (count: number, box: BoxRef): BoxRef[] => Array.from({ length: count }, () => box);

/** Splits the stock between the shelves, the safe and the truck, and writes the signs. */
export const useWarehouseModel = (factory: FactoryState, load: Load): WarehouseModel => {
    const t = useTranslations('warehouse');
    const tType = useTranslations('eventType');
    const isHere = isTruckHere(factory, factory.settledAt);
    const inTruck = (eventId: number) => load.safeEventIds.includes(eventId);
    return {
        shelves: EVENT_TYPES.map((type) => {
            const left = (packed: boolean) => countIn(factory.stacks, { type, packed }) - countIn(load.stacks, { type, packed });
            const boxes = [true, false].flatMap((packed) =>
                repeat(Math.min(left(packed), SHELF_BOXES), { from: 'shelf', type, packed }),
            );
            return { label: tType(type), count: String(left(true) + left(false)), boxes: boxes.slice(0, SHELF_BOXES) };
        }),
        safe: {
            label: t('safe'),
            count: `${factory.safe.length}/${SAFE_PLACES}`,
            boxes: factory.safe
                .filter(({ eventId }) => !inTruck(eventId))
                .map(({ eventId, type }) => ({ from: 'safe', type, eventId })),
        },
        market: { label: t('market'), offer: t('marketOffer', { percent: PAY_PERCENT.black_market }) },
        truck: {
            label: `${t('truck')} ${loadSlots(load)}/${truckSlots(factory)}`,
            isHere,
            boxes: [
                ...factory.safe
                    .filter(({ eventId }) => inTruck(eventId))
                    .map(({ eventId, type }): BoxRef => ({ from: 'truckSafe', type, eventId })),
                ...load.stacks.flatMap(({ type, packed, count }) => repeat(count, { from: 'truck', type, packed })),
            ].slice(0, TRUCK_BOXES),
        },
    };
};
