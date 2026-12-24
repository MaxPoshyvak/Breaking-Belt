'use client';

import { useEffect, useRef } from 'react';
import { drawUpgradePicture, UPGRADE_PICTURE, type UpgradeKind } from '../lib/upgrade-picture';

const SCALE = 2;

/** What gets better, drawn from the same pieces as in the factory. */
export const UpgradePicture = ({ kind }: { kind: UpgradeKind }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    const { width, height } = UPGRADE_PICTURE;
    useEffect(() => {
        ref.current?.getContext('2d')?.drawImage(drawUpgradePicture(kind), 0, 0);
    }, [kind]);
    return (
        <canvas
            ref={ref}
            aria-hidden
            width={width}
            height={height}
            style={{ width: width * SCALE, height: height * SCALE }}
            className="box-content shrink-0 border-u border-ink [image-rendering:pixelated]"
        />
    );
};
