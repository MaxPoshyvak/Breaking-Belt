'use client';

import { useTranslations } from 'next-intl';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { useFactory } from '../model/FactoryProvider';

interface Props {
    /** In cents. Null when there is nothing more to buy. */
    cost: number | null;
    isPending: boolean;
    onBuy: () => void;
    /** Names the thing for screen readers: many buttons on the screen say only "Buy". */
    label: string;
}

/** Buys something, or says how much money is missing. */
export const BuyButton = ({ cost, isPending, onBuy, label }: Props) => {
    const t = useTranslations('upgrade');
    const money = useMoney();
    const balance = useFactory()?.factory.moneyCents ?? 0;
    if (cost === null) return <p className="text-rivet">{t('max')}</p>;
    const missing = cost - balance;
    return (
        <div className="flex shrink-0 flex-col items-end">
            <Button
                aria-label={`${label}. ${t('buy', { cost: money(cost) })}`}
                disabled={missing > 0 || isPending}
                onClick={onBuy}
            >
                {t('buy', { cost: money(cost) })}
            </Button>
            {missing > 0 && <p className="mt-1 text-sm">{t('missing', { amount: money(missing) })}</p>}
        </div>
    );
};
