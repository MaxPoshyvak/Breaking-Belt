'use client';

import { createContext, use, useSyncExternalStore, type ReactNode } from 'react';
import type { FactorySnapshot, FactoryStore } from './factory-store';

const StoreContext = createContext<FactoryStore | null>(null);

export const FactoryProvider = ({ store, children }: { store: FactoryStore; children: ReactNode }) => (
    <StoreContext value={store}>{children}</StoreContext>
);

export const useFactoryStore = (): FactoryStore => {
    const store = use(StoreContext);
    if (!store) throw new Error('FactoryProvider is missing');
    return store;
};

/** The factory of the player. Null until the page knows whose factory it is. */
export const useFactory = (): FactorySnapshot | null => {
    const store = useFactoryStore();
    return useSyncExternalStore(store.subscribe, store.getSnapshot, () => null);
};
