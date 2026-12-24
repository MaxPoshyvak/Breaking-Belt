'use client';

import type { Goods } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGoodsName } from '@/entities/factory';
import { drawStore, STORE_WIDTH, storeHeight } from '../lib/store-picture';

const SCALE = 2;

interface Props {
    type: Goods['type'];
    scanned?: boolean;
    count: number;
    places: number;
    /** What it is waiting for. */
    children: ReactNode;
    /** A button for this rack. */
    action?: ReactNode;
}

/** A small rack for one kind of goods inside a machine. */
export const MachineStore = ({ type, scanned = false, count, places, children, action }: Props) => {
    const t = useTranslations('machine');
    const nameOf = useGoodsName();
    const ref = useRef<HTMLCanvasElement>(null);
    const rack = useRef<HTMLLIElement>(null);
    // In art pixels. The rack is as wide as its place, but its pixels stay square.
    const [width, setWidth] = useState(STORE_WIDTH);
    const height = storeHeight(places);
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(Math.max(STORE_WIDTH, Math.floor(entry!.contentRect.width / SCALE))));
        observer.observe(rack.current!);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        const context = ref.current?.getContext('2d');
        context?.clearRect(0, 0, width, height);
        context?.drawImage(drawStore({ type, scanned, packed: false }, count, places, width), 0, 0);
    }, [type, scanned, count, places, width, height]);
    return (
        <li ref={rack} className="flex min-w-0 flex-col">
            <p
                style={{ width: width * SCALE }}
                className="flex min-h-7 grow items-end justify-between gap-2 border-u border-b-0 border-ink bg-beam px-2 py-1 text-sm leading-tight font-semibold shadow-[inset_0_var(--spacing-u)_0_var(--color-beam-light)]"
            >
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
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <p>{children}</p>
                {action}
            </div>
        </li>
    );
};
