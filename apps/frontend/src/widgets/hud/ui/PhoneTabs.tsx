'use client';

import { countSlots, hasOrders, isOrderReady, warehouseSlots } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { useFactory } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { Plate } from '@/shared/ui/Plate';

interface Props {
    isWarehouseOpen: boolean;
    onToggleWarehouse: () => void;
    onOpenOrders: () => void;
}

const Tab = ({ className = '', ...props }: ComponentProps<'button'>) => (
    <Button className={`h-full min-w-0 flex-auto px-1! text-sm whitespace-nowrap tabular-nums ${className}`} {...props} />
);

/** Both screens and the orders, under the thumb. A phone has no room for them in the bar at the top. */
export const PhoneTabs = ({ isWarehouseOpen, onToggleWarehouse, onOpenOrders }: Props) => {
    const t = useTranslations('hud');
    const factory = useFactory()?.factory;
    if (!factory) return null;
    const { open } = factory.orders;
    const tab = (isHere: boolean) => ({
        'aria-current': isHere,
        className: isHere ? 'bg-notice' : '',
        onClick: () => !isHere && onToggleWarehouse(),
    });
    return (
        // Not fully opaque for the same reason as the bar at the top.
        <nav aria-label={t('screens')} className="fixed inset-x-0 bottom-0 z-20 h-tabs opacity-[0.999] sm:hidden">
            <Plate className="flex h-full gap-1.5 bg-hud p-1.5">
                <Tab {...tab(!isWarehouseOpen)}>{t('factory')}</Tab>
                <Tab {...tab(isWarehouseOpen)}>
                    {t('warehouse', { used: countSlots(factory.stacks), total: warehouseSlots(factory) })}
                </Tab>
                {hasOrders(factory) && (
                    <Tab
                        aria-haspopup="dialog"
                        className={open.some((order) => isOrderReady(factory, order)) ? 'text-money' : ''}
                        onClick={onOpenOrders}
                    >
                        {t('orders', { count: open.length })}
                    </Tab>
                )}
            </Plate>
        </nav>
    );
};
