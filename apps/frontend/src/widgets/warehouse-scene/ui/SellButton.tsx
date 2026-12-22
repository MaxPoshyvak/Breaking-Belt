'use client';

import { totalValue } from '@my-app/engine';
import type { SaleVia } from '@my-app/types';
import { useTranslations } from 'next-intl';
import type { FactorySnapshot } from '@/entities/factory';
import { loadSlots, loadStacks, useSellBoxes, type Load } from '@/features/sell-boxes';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';

interface Props {
    via: SaleVia;
    snapshot: FactorySnapshot;
    load: Load;
    onSold: () => void;
}

const TEXT = {
    truck: { empty: 'sendEmpty', full: 'send' },
    black_market: { empty: 'marketEmpty', full: 'sale.sell' },
} as const;

/** Sells what is laid out. The same button for the truck and for the black market. */
export const SellButton = ({ via, snapshot, load, onSold }: Props) => {
    const t = useTranslations('warehouse');
    const money = useMoney();
    const { sell, isPending, errorCode } = useSellBoxes();
    const isEmpty = loadSlots(load) === 0;
    const amount = totalValue(loadStacks(load, snapshot.factory), snapshot.multipliers, via);
    return (
        <>
            <Button
                className="w-full py-2 text-money"
                disabled={isEmpty || isPending}
                onClick={() => sell({ via, ...load }, onSold)}
            >
                {isEmpty ? t(TEXT[via].empty) : t(TEXT[via].full, { amount: money(amount) })}
            </Button>
            <ErrorText code={errorCode} />
        </>
    );
};
