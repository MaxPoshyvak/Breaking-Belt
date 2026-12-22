'use client';

import type { LineFilter } from '@my-app/types';
import { useFactoryAction } from '@/entities/factory';

export const useSetFilter = (line: number) => {
    const { run, ...state } = useFactoryAction();
    return { ...state, setFilter: (filter: LineFilter, onDone: () => void) => run({ kind: 'setFilter', line, filter }, onDone) };
};
