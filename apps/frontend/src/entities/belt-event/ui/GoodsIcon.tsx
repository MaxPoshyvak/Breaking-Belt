'use client';

import type { Goods } from '@my-app/engine';
import { useEffect, useRef } from 'react';
import { drawGoods } from './goods-art';

const SCALE = 2;

interface Props extends Partial<Omit<Goods, 'type'>> {
    type: Goods['type'];
    className?: string;
}

/** The same picture as in the scene, for windows. The text next to it says what it is. */
export const GoodsIcon = ({ type, scanned = false, packed = false, className = '' }: Props) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        const picture = drawGoods({ type, scanned, packed });
        canvas.width = picture.width;
        canvas.height = picture.height;
        // Whole pixels only: every picture has its own size.
        canvas.style.width = `${picture.width * SCALE}px`;
        canvas.getContext('2d')?.drawImage(picture, 0, 0);
    }, [type, scanned, packed]);
    return (
        <span aria-hidden className={`flex h-8.5 shrink-0 items-center justify-center ${packed ? 'w-10.5' : 'w-8.5'} ${className}`}>
            <canvas ref={ref} width={17} height={17} className="[image-rendering:pixelated]" />
        </span>
    );
};
