'use client';

import type { MachineKind, MachinePlace } from '@my-app/types';
import { useFactoryAction } from '@/entities/factory';

export const usePlaceMachine = () => {
    const { run, ...state } = useFactoryAction();
    return {
        ...state,
        place: (kind: MachineKind, place: MachinePlace, onDone: () => void) =>
            run({ kind: 'buyMachine', machine: { ...place, kind } }, onDone),
        move: (from: MachinePlace, to: MachinePlace, onDone: () => void) =>
            run({ kind: 'moveMachine', move: { from, to } }, onDone),
    };
};
