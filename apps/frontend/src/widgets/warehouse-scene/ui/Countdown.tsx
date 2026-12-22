'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

const SECOND_MS = 1000;

/** Says when the truck is back. `left` comes from the server clock, and the seconds in between are counted here. */
export const Countdown = ({ left }: { left: number }) => {
    const t = useTranslations('warehouse');
    const [passed, setPassed] = useState({ left, ms: 0 });
    useEffect(() => {
        const start = performance.now();
        const timer = setInterval(() => setPassed({ left, ms: performance.now() - start }), SECOND_MS);
        return () => clearInterval(timer);
    }, [left]);
    const seconds = Math.max(0, Math.ceil((left - (passed.left === left ? passed.ms : 0)) / SECOND_MS));
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    return <p className="font-semibold tabular-nums">{t('truckAway', { time })}</p>;
};
