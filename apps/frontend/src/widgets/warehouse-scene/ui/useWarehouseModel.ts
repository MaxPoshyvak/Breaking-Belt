'use client';

import { hasOrders, isOrderReady, isProduct, isRare, isTruckHere, lineBeltPercent, ORDERS, PAY_PERCENT, SAFE_PLACES, truckSlots } from '@my-app/engine';
import { EVENT_TYPES, GOODS_TYPES, type FactoryState, type GoodsType } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { lineSpeed } from '@/entities/belt-event';
import { useGoodsName } from '@/entities/factory';
import { countIn, loadSlots, takeOut, type Load } from '@/features/sell-boxes';
import { MARKET_BOXES, TRUCK_BOXES, type BoxRef, type WarehouseModel } from '../lib/createWarehouseScene';
import { bayBoxes } from '../lib/layout';
import { shareShelf } from '../lib/shelf';

const repeat = (count: number, box: BoxRef): BoxRef[] => Array.from({ length: count }, () => box);

/** Boxes that are laid out for a sale, the ones from the safe first. */
const laidOut = (from: 'truck' | 'market', factory: FactoryState, load: Load, places: number): BoxRef[] =>
    [
        ...factory.safe
            .filter(({ eventId }) => load.safeEventIds.includes(eventId))
            .map(({ eventId, type }): BoxRef => ({ from, type, scanned: false, packed: false, eventId })),
        ...load.stacks.flatMap(({ count, ...goods }) => repeat(count, { from, ...goods })),
    ].slice(0, places);

/** Kinds of one type, the dearest first. */
const KINDS = [
    { scanned: true, packed: true },
    { scanned: false, packed: true },
    { scanned: true, packed: false },
    { scanned: false, packed: false },
];

/** Products need bays only when the factory can make them. */
const hasProducts = ({ machines, stacks }: FactoryState) =>
    machines.some(({ kind }) => kind === 'combiner') || stacks.some(({ type }) => isProduct(type));

/** Splits the stock between the shelves, the truck and the counter, and writes the signs. */
export const useWarehouseModel = (factory: FactoryState, truck: Load, market: Load, delivered: number): WarehouseModel => {
    const t = useTranslations('warehouse');
    const nameOf = useGoodsName();
    const left = takeOut(takeOut(factory, truck), market);
    const onCounter = loadSlots(market);
    const { open } = factory.orders;
    const types: readonly GoodsType[] = hasProducts(factory) ? GOODS_TYPES : EVENT_TYPES;

    const shelf = (type: GoodsType): WarehouseModel['shelves'][number] => {
        const inStock = factory.stacks.some((stack) => stack.type === type);
        // Rare boxes live in the safe. They need a bay only when the safe was full.
        if (!isProduct(type) && isRare(type) && !inStock) return { label: '', count: '', boxes: [] };
        const counts = KINDS.map((kind) => countIn(left.stacks, { type, ...kind }));
        const boxes = shareShelf(counts, bayBoxes(types.length)).flatMap((share, index) =>
            repeat(share, { from: 'shelf', type, ...KINDS[index]! }),
        );
        return { label: nameOf({ type }), count: String(counts.reduce((sum, count) => sum + count, 0)), boxes };
    };
    return {
        lineSpeed: lineSpeed(lineBeltPercent(factory.lineBeltLevel)),
        shelves: types.map(shelf),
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
        orders: hasOrders(factory)
            ? {
                  label: t('orders', { count: open.length, max: ORDERS.maxOpen }),
                  note: open.some((order) => isOrderReady(factory, order)) ? t('ordersReady') : '',
                  isHere: open.length > 0,
                  delivered,
              }
            : null,
    };
};
