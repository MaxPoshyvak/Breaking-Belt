'use client';

import { useLayoutEffect, useRef } from 'react';
import { useMoney } from '@/shared/hooks/useMoney';

const COUNT_MS = 700;

/** The new amount is counted up or down like on an old till. The text is written past React, so nothing else redraws. */
export const Balance = ({ cents }: { cents: number }) => {
    const money = useMoney();
    const text = useRef<HTMLSpanElement>(null);
    const shown = useRef(cents);
    const final = money(cents);

    useLayoutEffect(() => {
        const element = text.current;
        const from = shown.current;
        if (!element || from === cents) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            shown.current = cents;
            return;
        }
        const start = performance.now();
        let frame = 0;
        const count = (now: number) => {
            const part = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
            // Whole dollars on the way: running cents would only make the text jump.
            const passed = from + (cents - from) * (1 - (1 - part) ** 3);
            shown.current = part === 1 ? cents : Math.round(passed / 100) * 100;
            element.textContent = part === 1 ? final : money(shown.current);
            if (part < 1) frame = requestAnimationFrame(count);
        };
        count(start);
        return () => {
            cancelAnimationFrame(frame);
            element.textContent = final;
        };
        // A new language only changes how the final text is written, and React does that.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cents]);

    return (
        <span key={cents} className="inline-block origin-left animate-pay">
            <span ref={text}>{final}</span>
        </span>
    );
};
