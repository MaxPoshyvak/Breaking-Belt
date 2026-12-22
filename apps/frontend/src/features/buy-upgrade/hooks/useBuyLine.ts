'use client';

import { useFactoryAction } from '@/entities/factory';

export const useBuyLine = () => {
    const { run, ...state } = useFactoryAction();
    return { ...state, buyLine: (onDone: () => void) => run({ kind: 'addLine' }, onDone) };
};
