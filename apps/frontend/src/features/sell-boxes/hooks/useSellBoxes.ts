'use client';

import type { SaleRequest } from '@my-app/types';
import { useFactoryAction } from '@/entities/factory';

export const useSellBoxes = () => {
    const { run, ...state } = useFactoryAction();
    return { ...state, sell: (sale: SaleRequest, onDone?: () => void) => run({ kind: 'sell', sale }, onDone) };
};
