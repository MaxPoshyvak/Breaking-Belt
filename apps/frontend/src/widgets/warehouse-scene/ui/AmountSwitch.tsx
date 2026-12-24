'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/Button';

/** How many boxes one click or one drag moves. */
export const AMOUNTS = [1, 10, 'all'] as const;
export type Amount = (typeof AMOUNTS)[number];

export const AmountSwitch = ({ amount, onChange }: { amount: Amount; onChange: (amount: Amount) => void }) => {
    const t = useTranslations('warehouse');
    return (
        <div role="group" aria-label={t('amount')} className="flex items-center gap-1">
            <span aria-hidden className="mr-2 font-semibold">
                {t('amount')}
            </span>
            {AMOUNTS.map((one) => (
                <Button key={one} className="tile" aria-pressed={one === amount} onClick={() => onChange(one)}>
                    {one === 'all' ? t('sale.all') : one}
                </Button>
            ))}
        </div>
    );
};
