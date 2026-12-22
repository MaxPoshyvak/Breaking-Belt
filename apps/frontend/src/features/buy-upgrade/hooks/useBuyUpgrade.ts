'use client';

import type { UpgradeRequest } from '@my-app/types';
import { useFactoryAction } from '@/entities/factory';

export const useBuyUpgrade = () => {
    const { run, ...state } = useFactoryAction();
    return { ...state, buy: (upgrade: UpgradeRequest) => run({ kind: 'upgrade', upgrade }) };
};
