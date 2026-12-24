'use client';

import { PACKER, type Goods } from '@my-app/engine';
import { useFormatter } from 'next-intl';
import { useEffect, useRef } from 'react';
import { drawGoods } from './goods-art';

/** Whole pixels only. The place is as large as the largest picture. */
const PLACE = { 2: 'h-8.5 w-8.5', 4: 'h-17 w-17' } as const;

interface Props extends Partial<Omit<Goods, 'type'>> {
    type: Goods['type'];
    scale?: keyof typeof PLACE;
    className?: string;
}

/** The same picture as in the scene, for windows. A pack also says how many are in it. The text next to it says what it is. */
export const GoodsIcon = ({ type, scanned = false, packed = false, scale = 2, className = '' }: Props) => {
    const format = useFormatter();
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        const picture = drawGoods({ type, scanned, packed });
        canvas.width = picture.width;
        canvas.height = picture.height;
        // Whole pixels only: every picture has its own size.
        canvas.style.width = `${picture.width * scale}px`;
        canvas.getContext('2d')?.drawImage(picture, 0, 0);
    }, [type, scanned, packed, scale]);
    return (
        <span aria-hidden className={`relative flex shrink-0 items-center justify-center ${packed ? 'h-8.5 w-10.5' : PLACE[scale]} ${className}`}>
            <canvas ref={ref} width={17} height={17} className="[image-rendering:pixelated]" />
            {packed && (
                <span className="absolute -top-1.5 -left-1.5 border-2 border-ink bg-steel-shade px-0.5 text-[0.6875rem] leading-none font-bold text-money">
                    {`×${format.number(PACKER.boxes)}`}
                </span>
            )}
        </span>
    );
};
