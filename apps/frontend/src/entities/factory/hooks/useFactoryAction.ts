'use client';

import type { FactoryView } from '@my-app/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, errorCodeOf } from '@/shared/api/apiClient';
import { hasSession, startGuestSession } from '@/shared/api/session';
import { playSound, type SoundName } from '@/shared/lib/sound';
import { factoryKeys } from '../api/factory.keys';
import { factoryService, type FactoryAction } from '../api/factory.service';
import { useFactoryStore } from '../model/FactoryProvider';

interface Variables {
    action: FactoryAction;
    /** One per click, so a repeated request never does the same thing twice. */
    key: string;
}

/** What a change sounds like once the server has agreed. The rest is quiet. */
const SOUND_OF: Partial<Record<FactoryAction['kind'], SoundName>> = {
    sell: 'sale',
    upgrade: 'upgrade',
    addLine: 'upgrade',
    buyMachine: 'upgrade',
    moveMachine: 'clank',
    removeMachine: 'clank',
    setCombiner: 'clank',
    setMachineFilter: 'clank',
    emptyShelf: 'clank',
    feedCombiner: 'clank',
    emptyTray: 'clank',
    feedShelf: 'clank',
    deliverOrder: 'sale',
    refuseOrder: 'clank',
    hangUp: 'clank',
    takeDown: 'clank',
};

/**
 * The common path of every change. Features build their own hooks on it.
 * The first action of a visitor creates the guest, together with everything the arms have caught so far.
 */
export const useFactoryAction = (kind?: FactoryAction['kind']) => {
    const store = useFactoryStore();
    const client = useQueryClient();
    const { mutate, isPending, error, reset } = useMutation<FactoryView, Error, Variables>({
        mutationKey: kind && factoryKeys.action(kind),
        // One after another: two quick first clicks must not make two guests.
        scope: { id: 'factory' },
        mutationFn: async ({ action, key }) => {
            // A retry after a lost answer may find the guest already there.
            if (!store.getSnapshot()?.isSaved && !(await hasSession())) {
                if (store.openedAt === null) throw new ApiError('NETWORK_ERROR', 'The factory is not loaded yet');
                await startGuestSession(store.openedAt);
            }
            // An older answer on its way must not cover the new one.
            await client.cancelQueries({ queryKey: factoryKeys.view() });
            return factoryService.change(action, key);
        },
        retry: (failures, failure) => failures < 2 && failure instanceof ApiError && failure.code === 'NETWORK_ERROR',
        onSuccess: (view, { action }) => {
            const sound = SOUND_OF[action.kind];
            if (sound) playSound(sound);
            store.applyServer(view, Date.now());
            client.setQueryData(factoryKeys.view(), view);
            // The feature goes on only when the wall is up to date, so the museum never opens without the new picture.
            if (action.kind === 'hangUp' || action.kind === 'takeDown') return client.invalidateQueries({ queryKey: factoryKeys.museum() });
        },
        // The factory is not what this page thought. Ask again.
        onError: () => {
            playSound('refuse');
            void client.invalidateQueries({ queryKey: factoryKeys.museum() });
            return client.invalidateQueries({ queryKey: factoryKeys.view() });
        },
    });
    return {
        run: (action: FactoryAction, onDone?: (view: FactoryView) => void) =>
            mutate({ action, key: crypto.randomUUID() }, { onSuccess: onDone }),
        isPending,
        errorCode: error && errorCodeOf(error),
        reset,
    };
};
