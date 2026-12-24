'use client';

import type { BuyMachineRequest, CombinerSettings, MachineFilter, MachinePlace, PackKey } from '@my-app/types';
import { useFactoryAction, type MachineUpgrade } from '@/entities/factory';

export const usePlaceMachine = () => {
    const { run, ...state } = useFactoryAction();
    return {
        ...state,
        place: (machine: BuyMachineRequest, onDone: () => void) => run({ kind: 'buyMachine', machine }, onDone),
        move: (from: MachinePlace, to: MachinePlace, onDone: () => void) =>
            run({ kind: 'moveMachine', move: { from, to } }, onDone),
        remove: (place: MachinePlace, onDone: () => void) => run({ kind: 'removeMachine', place }, onDone),
        setCombiner: (place: MachinePlace, settings: CombinerSettings, onDone: () => void) =>
            run({ kind: 'setCombiner', combiner: { place, settings } }, onDone),
        upgrade: (upgrade: MachineUpgrade) => run({ kind: 'upgrade', upgrade }),
        setFilter: (place: MachinePlace, filter: MachineFilter, onDone: () => void) =>
            run({ kind: 'setMachineFilter', request: { place, filter } }, onDone),
        emptyShelf: (place: MachinePlace, goods: PackKey) => run({ kind: 'emptyShelf', request: { place, goods } }),
    };
};
