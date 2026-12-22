'use client';

import { useRef, type PointerEvent, type WheelEvent } from 'react';

const TOUCH_PX = 60;
const WHEEL_PX = 120;
/** A pause this long ends a swipe on a touchpad. */
const PAUSE_MS = 250;

/** Calls `onSwipe` with the side the player wants to look at: a finger that moves left shows what is on the right. */
export const useSideSwipe = (onSwipe: (side: 'left' | 'right') => void) => {
    const start = useRef<{ x: number; y: number } | null>(null);
    const wheel = useRef({ sum: 0, at: 0 });

    return {
        onPointerDown: (event: PointerEvent) => {
            start.current = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
        },
        onPointerUp: (event: PointerEvent) => {
            const from = start.current;
            start.current = null;
            if (!from) return;
            const dx = event.clientX - from.x;
            if (Math.abs(dx) < TOUCH_PX || Math.abs(dx) < Math.abs(event.clientY - from.y) * 2) return;
            onSwipe(dx < 0 ? 'right' : 'left');
        },
        onWheel: (event: WheelEvent) => {
            if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
            const state = wheel.current;
            const sum = event.timeStamp - state.at > PAUSE_MS ? event.deltaX : state.sum + event.deltaX;
            wheel.current = { sum, at: event.timeStamp };
            if (Math.abs(sum) < WHEEL_PX) return;
            wheel.current.sum = 0;
            onSwipe(sum > 0 ? 'right' : 'left');
        },
    };
};
