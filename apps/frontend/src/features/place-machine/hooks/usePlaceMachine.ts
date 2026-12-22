'use client';

import type { BuyMachineRequest, CombinerSettings, MachinePlace } from '@my-app/types';
import { useFactoryAction } from '@/entities/factory';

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
    };
};
