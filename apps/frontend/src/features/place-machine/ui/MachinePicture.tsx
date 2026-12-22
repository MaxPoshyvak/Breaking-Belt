'use client';

import type { MachineKind } from '@my-app/types';
import { useEffect, useRef } from 'react';
import { drawMachinePicture, PICTURE } from '../lib/machine-picture';

const SCALE = 2;

/** The machine at work, drawn from the same pieces as in the factory. The text under it says what it is. */
export const MachinePicture = ({ kind }: { kind: MachineKind }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        ref.current?.getContext('2d')?.drawImage(drawMachinePicture(kind), 0, 0);
    }, [kind]);
    return (
        <div aria-hidden className="flex justify-center overflow-hidden border-u border-ink">
            <canvas
                ref={ref}
                width={PICTURE.width}
                height={PICTURE.height}
                style={{ width: PICTURE.width * SCALE, height: PICTURE.height * SCALE }}
                className="max-w-none shrink-0 [image-rendering:pixelated]"
            />
        </div>
    );
};
