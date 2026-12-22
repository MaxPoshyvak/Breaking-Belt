'use client';

import { SLOT_MS } from '@my-app/engine';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiError } from '@/shared/api/apiClient';
import { endSession, hasSession } from '@/shared/api/session';
import { factoryKeys } from '../api/factory.keys';
import { factoryService } from '../api/factory.service';
import { FactoryStore, type BeltSource } from '../model/factory-store';

const SYNC_EVERY_MS = 2 * 60_000;
const NOBODY_CODES = ['UNAUTHORIZED', 'FACTORY_NOT_FOUND'];

/** Null means a new visitor: the server knows nothing about them. */
const loadView = async (signal: AbortSignal) => {
    if (!(await hasSession())) return null;
    try {
        return await factoryService.getView(signal);
    } catch (error) {
        if (!(error instanceof ApiError) || !NOBODY_CODES.includes(error.code)) throw error;
        await endSession();
        return null;
    }
};

interface Belt extends BeltSource {
    subscribe: (listener: () => void) => () => void;
}

/** Owns the factory of this page: loads it, runs it between answers and corrects it after each one. */
export const useSyncFactory = (belt: Belt): FactoryStore => {
    const [store] = useState(() => new FactoryStore(belt));
    const { data: view } = useQuery({
        queryKey: factoryKeys.view(),
        queryFn: ({ signal }) => loadView(signal),
        refetchInterval: SYNC_EVERY_MS,
        refetchOnWindowFocus: 'always',
        retry: true,
    });
    const { data: prices } = useQuery({
        queryKey: factoryKeys.prices(),
        queryFn: ({ signal }) => factoryService.getPrices(signal),
        enabled: view === null,
        staleTime: Infinity,
    });

    useEffect(() => {
        if (view) store.applyServer(view, Date.now());
        // A repeated "nobody" must not start the factory of a visitor again.
        else if (view === null && store.getSnapshot()?.isSaved !== false && !store.openStarter(Date.now())) {
            const stop = belt.subscribe(() => {
                if (store.openStarter(Date.now())) stop();
            });
            return stop;
        }
    }, [belt, store, view]);

    useEffect(() => {
        if (prices) store.setPrices(prices.multipliers);
    }, [prices, store, view]);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        /** Wakes up right after the next slot has passed the arms. */
        const run = () => {
            const clock = Date.now();
            store.advance(clock);
            const now = belt.now(clock) ?? clock;
            timer = setTimeout(run, SLOT_MS - (now % SLOT_MS) + 5);
        };
        run();
        const stop = belt.subscribe(() => store.advance(Date.now()));
        return () => {
            clearTimeout(timer);
            stop();
        };
    }, [belt, store]);

    return store;
};
