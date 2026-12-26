'use client';

import type { BuyMachineRequest, CombinerSettings, MachineFilter, MachinePlace, PackKey } from '@my-app/types';
import { useFactoryAction, useFactoryStore, type MachineUpgrade } from '@/entities/factory';

export const usePlaceMachine = () => {
    const { run, ...state } = useFactoryAction();
    const store = useFactoryStore();
    return {
        ...state,
        place: (machine: BuyMachineRequest, onDone: () => void) => run({ kind: 'buyMachine', machine }, onDone),
        move: (from: MachinePlace, to: MachinePlace, onDone: () => void) =>
            run({ kind: 'moveMachine', move: { from, to } }, onDone),
        remove: (place: MachinePlace, onDone: () => void) => run({ kind: 'removeMachine', place }, onDone),
        setCombiner: (place: MachinePlace, settings: CombinerSettings, onDone: () => void) =>
            run({ kind: 'setCombiner', combiner: { place, settings } }, onDone),
        feed: (place: MachinePlace, part: 0 | 1) =>
            run({ kind: 'feedCombiner', request: { place, part } }, store.prepareFeed(place, part, Date.now())),
        emptyTray: (place: MachinePlace, part: 0 | 1) => run({ kind: 'emptyTray', request: { place, part } }),
        feedShelf: (place: MachinePlace, goods: PackKey) =>
            run({ kind: 'feedShelf', request: { place, goods } }, store.preparePack(place, goods, Date.now())),
        upgrade: (upgrade: MachineUpgrade) => run({ kind: 'upgrade', upgrade }),
        setFilter: (place: MachinePlace, filter: MachineFilter, onDone: () => void) =>
            run({ kind: 'setMachineFilter', request: { place, filter } }, onDone),
        emptyShelf: (place: MachinePlace, goods: PackKey) => run({ kind: 'emptyShelf', request: { place, goods } }),
    };
};
