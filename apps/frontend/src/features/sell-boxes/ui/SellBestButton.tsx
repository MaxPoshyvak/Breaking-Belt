'use client';

import { pickBest, totalValue } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useFactory } from '@/entities/factory';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useSellBoxes } from '../hooks/useSellBoxes';

/** One click: the most valuable boxes go into the truck and the truck leaves. */
export const SellBestButton = () => {
    const t = useTranslations('hud');
    const money = useMoney();
    const snapshot = useFactory();
    const { sell, isPending, errorCode } = useSellBoxes();
    if (!snapshot) return null;
    const { factory, multipliers } = snapshot;
    const amount = totalValue(pickBest(factory, multipliers, 'truck'), multipliers, 'truck');
    return (
        <>
            <Button className="text-money" disabled={isPending} onClick={() => sell({ via: 'truck', stacks: 'best' })}>
                {t('sellBest', { amount: money(amount) })}
            </Button>
            <ErrorText code={errorCode} />
        </>
    );
};
