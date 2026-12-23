'use client';

import { useFactoryAction } from '@/entities/factory';

/** Moves a rare box between the safe and the wall of the museum. */
export const useHangBox = () => {
    const { run, isPending, errorCode } = useFactoryAction();
    return {
        hangUp: (eventId: number, onDone?: () => void) => run({ kind: 'hangUp', eventId }, onDone),
        takeDown: (eventId: number) => run({ kind: 'takeDown', eventId }),
        isPending,
        errorCode,
    };
};
