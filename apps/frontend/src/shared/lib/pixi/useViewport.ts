'use client';

import { useEffect, useState } from 'react';
import { fitViewport, type Viewport } from './viewport';

/** Null until the browser has told us the window size. */
export const useViewport = (): Viewport | null => {
    const [viewport, setViewport] = useState<Viewport | null>(null);
    useEffect(() => {
        const update = () => setViewport(fitViewport(window.innerWidth, window.innerHeight, window.devicePixelRatio));
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);
    return viewport;
};
