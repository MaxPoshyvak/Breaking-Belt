'use client';

import { ORDERS } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFactory } from '@/entities/factory';
import { OrderCard } from '@/features/deliver-order';
import { Dialog } from '@/shared/ui/Dialog';

const MINUTE_MS = 60_000;

/** All open orders. The same window opens from the bar at the top and from the second truck. */
export const OrdersDialog = ({ onClose }: { onClose: () => void }) => {
    const t = useTranslations('orders');
    const titleId = useId();
    const snapshot = useFactory();
    if (!snapshot) return null;
    const { orders, settledAt } = snapshot.factory;
    const isFull = orders.open.length >= ORDERS.maxOpen;
    const wait = Math.max(1, Math.ceil((orders.nextAt - settledAt) / MINUTE_MS));
    // The timetable went on, but the factory had nothing to offer.
    const isIdle = orders.open.length === 0 && orders.made === 0 && orders.nextAt > 0;
    return (
        <Dialog modal titleId={titleId} title={t('title')} onClose={onClose} className="m-auto w-140 max-w-[calc(100vw-2rem)]">
            <p>{t('text')}</p>
            {orders.open.length === 0 && <p className="font-semibold">{t('none')}</p>}
            <ul className="flex flex-col gap-3">
                {orders.open.map((order) => (
                    <OrderCard key={order.id} order={order} snapshot={snapshot} />
                ))}
            </ul>
            {isIdle && <p>{t('nothing')}</p>}
            <p className="text-sm">{isFull ? t('all', { count: orders.open.length }) : t('next', { minutes: wait })}</p>
            {orders.open.length > 0 && <p className="text-sm">{t('kept')}</p>}
        </Dialog>
    );
};
