'use client';

import { useCallback, useState, type CSSProperties } from 'react';
import { useBeltStream } from '@/entities/belt-event';
import { useViewport } from '@/shared/lib/pixi/useViewport';
import { EventCard } from '@/widgets/event-card';
import { FactoryScene } from '@/widgets/factory-scene';
import { Hud } from '@/widgets/hud';
import { tiny5 } from './fonts';

/** Puts the scene and the interface around it together. */
export const Game = () => {
    const { timeline, isLost } = useBeltStream();
    const viewport = useViewport();
    const [openEventId, setOpenEventId] = useState<number | null>(null);
    const close = useCallback(() => setOpenEventId(null), []);

    return (
        <main
            className="h-dvh overflow-hidden"
            style={viewport ? ({ '--u': `${viewport.unit}px` } as CSSProperties) : undefined}
        >
            {viewport && (
                <FactoryScene
                    timeline={timeline}
                    viewport={viewport}
                    labelFont={tiny5.style.fontFamily}
                    onOpenBox={setOpenEventId}
                />
            )}
            <Hud isLost={isLost} />
            {openEventId !== null && <EventCard key={openEventId} id={openEventId} onClose={close} />}
        </main>
    );
};
