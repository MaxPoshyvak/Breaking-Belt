'use client';

import type { Goods } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { useGoodsName } from '@/entities/factory';
import { drawStore, storeSize } from '../lib/store-picture';

const SCALE = 2;

interface Props {
    type: Goods['type'];
    scanned?: boolean;
    count: number;
    places: number;
    /** What it is waiting for. */
    children: ReactNode;
}

/** A small rack for one kind of goods inside a machine. */
export const MachineStore = ({ type, scanned = false, count, places, children }: Props) => {
    const t = useTranslations('machine');
    const nameOf = useGoodsName();
    const ref = useRef<HTMLCanvasElement>(null);
    const { width, height } = storeSize(places);
    useEffect(() => {
        const context = ref.current?.getContext('2d');
        context?.clearRect(0, 0, width, height);
        context?.drawImage(drawStore({ type, scanned, packed: false }, count, places), 0, 0);
    }, [type, scanned, count, places, width, height]);
    return (
        <li className="flex flex-col" style={{ width: width * SCALE }}>
            <p className="flex min-h-7 grow items-end justify-between gap-2 border-u border-b-0 border-ink bg-beam px-2 py-1 text-sm leading-tight font-semibold shadow-[inset_0_var(--spacing-u)_0_var(--color-beam-light)]">
                <span className="min-w-0">{nameOf({ type, scanned })}</span>
                <span className="text-money tabular-nums">{t('inside', { count, places })}</span>
            </p>
            <canvas
                ref={ref}
                aria-hidden
                width={width}
                height={height}
                style={{ width: width * SCALE, height: height * SCALE }}
                className="[image-rendering:pixelated]"
            />
            <p className="mt-1.5 text-sm">{children}</p>
        </li>
    );
};
