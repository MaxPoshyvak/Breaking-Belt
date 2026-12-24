'use client';

import type { MachineKind } from '@my-app/types';
import { useMachineText } from '../hooks/useMachineText';
import { MachinePicture } from './MachinePicture';

/** The machine at work and the main thing it does, in a word or a number. */
export const MachineBanner = ({ kind }: { kind: MachineKind }) => {
    const { effectOf } = useMachineText();
    return (
        <div className="relative">
            <MachinePicture kind={kind} />
            <p className="plate absolute right-0 bottom-0 px-2.5 py-1.5 text-lg leading-none font-semibold text-money">{effectOf(kind)}</p>
        </div>
    );
};
