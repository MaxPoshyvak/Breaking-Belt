'use client';

import { freePlaces, machineAt, placesOf } from '@my-app/engine';
import type { FactoryState, MachinePlace } from '@my-app/types';
import { useEffect, useEffectEvent } from 'react';
import { usePlaceMachine } from '@/features/place-machine';
import type { Move } from '../lib/carried';
import type { FactoryLayout } from '../lib/layout';
import { moveTargets } from '../lib/move-targets';

/** The machine that the player has taken from `place`, and everything about where it can go. */
export const useCarriedMachine = (
    factory: FactoryState | undefined,
    place: MachinePlace | null,
    { machineX }: FactoryLayout,
    onEnd: () => void,
) => {
    const { move, reset, isPending, errorCode } = usePlaceMachine();
    const machine = factory && place ? machineAt(factory, place) : undefined;
    const cancel = () => {
        reset();
        onEnd();
    };

    const onEscape = useEffectEvent((event: KeyboardEvent) => {
        // An open window closes first.
        if (event.key === 'Escape' && !document.querySelector('dialog[open]')) cancel();
    });
    const isMoving = place !== null;
    useEffect(() => {
        if (!isMoving) return;
        window.addEventListener('keydown', onEscape);
        return () => window.removeEventListener('keydown', onEscape);
    }, [isMoving]);

    if (!factory || !machine) return { carried: null, cancel };
    const from = { line: machine.line, slot: machine.slot };
    const places = freePlaces(factory, machine);
    const taken = placesOf(machine);
    const cells = new Map(
        places
            .flatMap((to) => placesOf({ kind: machine.kind, ...to }))
            .filter((cell) => !taken.some((own) => own.line === cell.line && own.slot === cell.slot))
            .map((cell) => [`${cell.line} ${cell.slot}`, cell]),
    );
    const lift: Move = { from, free: [...cells.values()] };
    return {
        carried: {
            kind: machine.kind,
            from,
            lift,
            targets: moveTargets(machine.kind, [from, ...places].sort((a, b) => a.line - b.line || a.slot - b.slot), machineX),
            isPending,
            errorCode,
            put: (to: MachinePlace) => move(from, to, onEnd),
        },
        cancel,
    };
};
