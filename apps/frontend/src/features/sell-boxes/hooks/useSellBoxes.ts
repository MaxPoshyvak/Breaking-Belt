'use client';

import type { SaleRequest } from '@my-app/types';
import { useFactoryAction } from '@/entities/factory';

/** When a sale fails, `SaleProblem` says why. */
export const useSellBoxes = () => {
    const { run, isPending } = useFactoryAction('sell');
    return { isPending, sell: (sale: SaleRequest, onDone?: () => void) => run({ kind: 'sell', sale }, onDone) };
};
