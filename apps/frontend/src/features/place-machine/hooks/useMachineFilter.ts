'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { canFilter } from '@my-app/engine';
import { machineFilterSchema, type FactoryMachine, type MachineFilter } from '@my-app/types';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { isSameMachineFilter } from '../model/machine-filter';
import type { usePlaceMachine } from './usePlaceMachine';

/** The same as right after buying the filter: everything passes into the machine. */
const EVERYTHING: MachineFilter = { mode: 'except', types: [] };

/** The filter that the player is choosing. The choice and its button stand in different parts of the window. */
export const useMachineFilter = (machine: FactoryMachine, actions: ReturnType<typeof usePlaceMachine>) => {
    const formId = useId();
    const [isApplied, setIsApplied] = useState(false);
    const saved = canFilter(machine) ? machine.filter : undefined;
    const { control, reset, handleSubmit } = useForm<MachineFilter>({
        resolver: zodResolver(machineFilterSchema),
        defaultValues: saved ?? EVERYTHING,
    });
    const [mode, types] = useWatch({ control, name: ['mode', 'types'] });
    const filter: MachineFilter = { mode, types };
    const isEmpty = mode === 'only' && types.length === 0;
    const place = { line: machine.line, slot: machine.slot };
    return {
        formId,
        isBought: saved !== undefined,
        filter,
        change: (next: MachineFilter) => {
            setIsApplied(false);
            reset(next);
        },
        save: handleSubmit((next) => actions.setFilter(place, next, () => setIsApplied(true))),
        isEmpty,
        isApplied,
        canSave: saved !== undefined && !isEmpty && !isSameMachineFilter(filter, saved) && !actions.isPending,
    };
};
