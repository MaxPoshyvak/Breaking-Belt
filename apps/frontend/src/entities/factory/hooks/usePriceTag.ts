'use client';

import { isProduct, PACKER, priceSteps, type Goods, type PriceStep } from '@my-app/engine';
import type { PriceMultipliers } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useMoney } from '@/shared/hooks/useMoney';
import type { PriceTag } from '@/shared/lib/pixi/price-tag';
import { useGoodsName } from './useGoodsName';

/** The name of a thing, its price by truck now, and how the machines have raised it. */
export const usePriceTag = (multipliers: PriceMultipliers) => {
    const t = useTranslations('goods');
    const tMachine = useTranslations('machine');
    const nameOf = useGoodsName();
    const money = useMoney();
    return (goods: Goods): PriceTag => {
        const steps = priceSteps(goods, multipliers);
        const labelOf = (from: PriceStep['from']): string => {
            if (from !== 'boxes') return tMachine(from);
            return isProduct(goods.type) ? t('parts') : t('boxes', { count: goods.packed ? PACKER.boxes : 1 });
        };
        return {
            // The steps below already say that it is scanned and packed.
            name: nameOf({ type: goods.type }),
            price: money(steps.reduce((sum, { cents }) => sum + cents, 0)),
            steps:
                steps.length === 1
                    ? []
                    : steps.map(({ from, cents }) => ({ label: labelOf(from), value: from === 'boxes' ? money(cents) : `+${money(cents)}` })),
        };
    };
};
