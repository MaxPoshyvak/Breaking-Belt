'use client';

import { useEffect, useRef } from 'react';

interface Props {
    /** The same function every time, or the picture is drawn again. */
    draw: () => HTMLCanvasElement;
    /** In art pixels. */
    width: number;
    height: number;
    scale?: number;
}

/** A small framed picture of pixel art. The text next to it says what it is. */
export const PixelPicture = ({ draw, width, height, scale = 2 }: Props) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const context = ref.current?.getContext('2d');
        context?.clearRect(0, 0, width, height);
        context?.drawImage(draw(), 0, 0);
    }, [draw, width, height]);
    return (
        <canvas
            ref={ref}
            aria-hidden
            width={width}
            height={height}
            style={{ width: width * scale, height: height * scale }}
            className="box-content shrink-0 border-u border-ink [image-rendering:pixelated]"
        />
    );
};
