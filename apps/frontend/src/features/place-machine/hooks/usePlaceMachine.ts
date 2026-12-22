'use client';

import type { MachinePlace } from '@my-app/types';
import { useFactoryAction } from '@/entities/factory';

export const usePlaceMachine = () => {
    const { run, ...state } = useFactoryAction();
    return {
        ...state,
        buyPacker: (place: MachinePlace, onDone: () => void) =>
            run({ kind: 'buyMachine', machine: { ...place, kind: 'packer' } }, onDone),
        move: (from: MachinePlace, to: MachinePlace, onDone: () => void) =>
            run({ kind: 'moveMachine', move: { from, to } }, onDone),
    };
};
