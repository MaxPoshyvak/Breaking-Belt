'use client';

import { countSlots, isOrderReady, orderValue, partProblems, PAY_PERCENT, stacksForOrder } from '@my-app/engine';
import type { FactoryState, Order } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { GoodsIcon } from '@/entities/belt-event';
import { useGoodsName, type FactorySnapshot } from '@/entities/factory';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { PixelIcon } from '@/shared/ui/PixelIcon';
import { useOrderActions } from '../hooks/useOrderActions';

const MINUTE_MS = 60_000;

/** A combiner has the recipe, and everything it needs comes to it. */
const isMade = (factory: FactoryState, { items }: Order): boolean =>
    items.every(({ type }) =>
        factory.machines.some((one) => one.kind === 'combiner' && one.recipe === type && partProblems(factory, one).length === 0),
    );

/** One open order: what it asks for, how much of it is ready, and the two answers to it. */
export const OrderCard = ({ order, snapshot: { factory, multipliers } }: { order: Order; snapshot: FactorySnapshot }) => {
    const t = useTranslations('orders');
    const nameOf = useGoodsName();
    const money = useMoney();
    const { deliver, refuse, isPending, errorCode } = useOrderActions();
    const [isRefusing, setIsRefusing] = useState(false);
    const isReady = isOrderReady(factory, order);
    const minutes = Math.ceil(Math.max(0, order.expiresAt - factory.settledAt) / MINUTE_MS);
    const left = { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
    return (
        <li className="flex flex-col gap-3 bg-steel-shade p-4">
            <div className="flex items-center justify-between gap-4">
                <h3 className={`text-lg leading-tight font-semibold ${order.kind === 'special' ? 'text-money' : ''}`}>
                    {t(order.kind, { times: PAY_PERCENT[order.kind] / 100 })}
                </h3>
                <p className="flex items-center gap-2 text-sm tabular-nums">
                    <PixelIcon name="clock" className="size-3.25" />
                    {left.hours > 0 ? t('left', left) : t('leftMinutes', left)}
                </p>
            </div>
            <ul className="flex flex-col gap-2.5">
                {order.items.map((item) => {
                    const has = countSlots(stacksForOrder(factory.stacks, { items: [item] }));
                    return (
                        <li key={`${item.type} ${item.packed}`} className="flex items-center gap-3">
                            <GoodsIcon type={item.type} packed={item.packed} />
                            <span className="min-w-0 grow">
                                <span className="flex items-baseline justify-between gap-3">
                                    {nameOf(item)}
                                    <span className={`font-semibold tabular-nums ${has === item.count ? 'text-done' : ''}`}>
                                        {t('has', { has, need: item.count })}
                                    </span>
                                </span>
                                <span aria-hidden className="mt-1 block h-2 border-u border-ink bg-steel">
                                    <span className={`block h-full ${has === item.count ? 'bg-done' : 'bg-money'}`} style={{ width: `${(has / item.count) * 100}%` }} />
                                </span>
                            </span>
                        </li>
                    );
                })}
            </ul>
            {order.kind === 'special' && !isReady && !isMade(factory, order) && <p className="text-sm">{t('specialHint')}</p>}
            <ErrorText code={errorCode} />
            {isRefusing ? (
                <div className="flex flex-wrap items-center gap-2">
                    <p className="mr-auto">{t('refuseSure')}</p>
                    <Button disabled={isPending} onClick={() => refuse(order.id)}>
                        {t('refuseYes')}
                    </Button>
                    <Button onClick={() => setIsRefusing(false)}>{t('keep')}</Button>
                </div>
            ) : (
                <div className="flex flex-wrap gap-2">
                    <Button icon="truck" className="grow text-money" disabled={!isReady || isPending} onClick={() => deliver(order.id)}>
                        {t('deliver', { amount: money(orderValue(factory, order, multipliers)) })}
                    </Button>
                    <Button onClick={() => setIsRefusing(true)}>{t('refuse')}</Button>
                </div>
            )}
        </li>
    );
};
