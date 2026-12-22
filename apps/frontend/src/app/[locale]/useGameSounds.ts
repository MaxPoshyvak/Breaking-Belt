'use client';

import { useEffect, useRef } from 'react';
import { playSound, setSoundPlace, wakeSound } from '@/shared/lib/sound';

const CONTROLS = 'button, a, summary, select';

/** Pixi shows the hand over the things that can be clicked. */
const isControl = (target: EventTarget | null) =>
    target instanceof HTMLCanvasElement
        ? target.style.cursor === 'pointer'
        : target instanceof Element && target.closest(CONTROLS) !== null;

/** The sounds that belong to the whole page: the background of each screen, the way between them and the buttons. */
export const useGameSounds = (place: 'factory' | 'warehouse') => {
    const last = useRef(place);
    useEffect(() => {
        setSoundPlace(place);
        if (last.current !== place) playSound('slide', { pan: place === 'warehouse' ? 0.5 : -0.5 });
        last.current = place;
    }, [place]);

    useEffect(() => {
        const onClick = ({ target }: MouseEvent) => {
            wakeSound();
            if (isControl(target)) playSound('click');
        };
        // Before the page itself reacts: a click may remove the button that was clicked.
        document.addEventListener('click', onClick, true);
        document.addEventListener('keydown', wakeSound, true);
        return () => {
            document.removeEventListener('click', onClick, true);
            document.removeEventListener('keydown', wakeSound, true);
        };
    }, []);
};
