'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';

/** Two screens side by side, like desktops on a Mac. */
export type Side = 'left' | 'right';

export const SLIDE_MS = 520;
const EASING = 'cubic-bezier(0.3, 0.9, 0.3, 1)';
/** After this part of the way the screen goes on by itself. On a wide screen a shorter way is enough. */
const ENOUGH = 0.25;
const ENOUGH_PX = 240;
/** A pause this long means that the fingers have left the touchpad. */
const PAUSE_MS = 110;
/** A shorter move of a finger is a tap. */
const TAP_PX = 10;

/** Fingers inside an open dialog do not move the screens. */
const isInDialog = ({ target }: { target: EventTarget }): boolean =>
    target instanceof Element && target.closest('dialog[open]') !== null;

interface Gesture {
    x: number;
    y: number;
    isMoving: boolean;
}

/**
 * Moves the screens with the keyboard, the buttons, a finger or the touchpad. While fingers move, the position is
 * written to the element directly: React hears only about the start and the end.
 */
export const useDesktops = (canMove: boolean) => {
    const track = useRef<HTMLDivElement>(null);
    const [side, setSide] = useState<Side>('left');
    const [isMoving, setIsMoving] = useState(false);
    const touch = useRef<Gesture | null>(null);
    const wheel = useRef({ sum: 0, isDone: false });
    const pause = useRef<ReturnType<typeof setTimeout>>(undefined);
    const slide = useRef<ReturnType<typeof setTimeout>>(undefined);

    /** `shift`: how far the fingers have moved the screens, in CSS pixels. */
    const place = (at: Side, shift: number, isSmooth: boolean) => {
        const element = track.current;
        if (!element) return;
        const width = window.innerWidth;
        const start = at === 'left' ? 0 : -width;
        const left = Math.min(0, Math.max(-width, start + shift));
        element.style.transition = isSmooth ? `transform ${SLIDE_MS}ms ${EASING}` : 'none';
        element.style.transform = isSmooth ? `translate3d(${left === 0 ? 0 : -100}%, 0, 0)` : `translate3d(${left}px, 0, 0)`;
    };

    const go = useCallback((to: Side) => {
        setSide(to);
        setIsMoving(true);
        place(to, 0, true);
        clearTimeout(slide.current);
        slide.current = setTimeout(() => setIsMoving(false), SLIDE_MS);
    }, []);

    useEffect(
        () => () => {
            clearTimeout(pause.current);
            clearTimeout(slide.current);
        },
        [],
    );

    const follow = (shift: number) => {
        clearTimeout(slide.current);
        setIsMoving(true);
        place(side, shift, false);
    };
    /** The side after a move that far. */
    const sideAfter = (shift: number): Side => {
        if (Math.abs(shift) < Math.min(window.innerWidth * ENOUGH, ENOUGH_PX)) return side;
        return shift < 0 ? 'right' : 'left';
    };

    const gestures = {
        onPointerDown: (event: PointerEvent) => {
            touch.current =
                canMove && event.pointerType !== 'mouse' && !isInDialog(event)
                    ? { x: event.clientX, y: event.clientY, isMoving: false }
                    : null;
        },
        onPointerMove: (event: PointerEvent) => {
            const from = touch.current;
            if (!from) return;
            const dx = event.clientX - from.x;
            if (!from.isMoving && Math.abs(dx) < Math.max(TAP_PX, Math.abs(event.clientY - from.y) * 2)) return;
            from.isMoving = true;
            follow(dx);
        },
        onPointerUp: (event: PointerEvent) => {
            const from = touch.current;
            touch.current = null;
            if (from?.isMoving) go(sideAfter(event.clientX - from.x));
        },
        onPointerCancel: () => {
            if (touch.current?.isMoving) go(side);
            touch.current = null;
        },
        onWheel: (event: WheelEvent) => {
            const state = wheel.current;
            const isSideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
            if (!canMove || isInDialog(event) || (!isSideways && state.sum === 0)) return;
            clearTimeout(pause.current);
            pause.current = setTimeout(() => {
                if (!state.isDone && state.sum !== 0) go(side);
                wheel.current = { sum: 0, isDone: false };
            }, PAUSE_MS);
            // The touchpad keeps sending the rest of the swing. One swing moves one screen.
            if (state.isDone) return;
            state.sum -= event.deltaX;
            const next = sideAfter(state.sum);
            if (next === side) return follow(state.sum);
            state.isDone = true;
            go(next);
        },
    };

    return { track, side, isMoving, go, gestures };
};
