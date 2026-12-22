'use client';

import type { AwayReport } from '@my-app/types';
import { useEffect, useState } from 'react';
import { useFactoryStore } from '@/entities/factory';
import { isNewReport } from '../lib/shown-report';

/** The report of the last return. The server repeats it for a few minutes, but only one tab shows it, and only once. */
export const useAwayReport = () => {
    const store = useFactoryStore();
    const [report, setReport] = useState<AwayReport | null>(null);
    useEffect(
        () =>
            store.subscribe(() => {
                const away = store.getSnapshot()?.away;
                if (away && isNewReport(away)) setReport(away);
            }),
        [store],
    );
    return { report, close: () => setReport(null) };
};
