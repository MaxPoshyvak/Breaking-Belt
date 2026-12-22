'use client';

import type { MachinePlace } from '@my-app/types';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useBeltStream } from '@/entities/belt-event';
import { FactoryProvider, useSyncFactory } from '@/entities/factory';
import { NewLineDialog } from '@/features/buy-upgrade';
import { MachineDialog } from '@/features/place-machine';
import { useSideSwipe } from '@/shared/hooks/useSideSwipe';
import { useViewport } from '@/shared/lib/pixi/useViewport';
import { EventCard } from '@/widgets/event-card';
import { FactoryScene } from '@/widgets/factory-scene';
import { Hud } from '@/widgets/hud';
import { LineDialog } from '@/widgets/line-dialog';
import { WarehouseScene } from '@/widgets/warehouse-scene';
import { tiny5 } from './fonts';

type Open =
    | { kind: 'box'; eventId: number }
    | { kind: 'line'; position: number }
    | { kind: 'place'; place: MachinePlace }
    | { kind: 'newLine' };

const isTyping = (target: EventTarget | null) =>
    target instanceof Element && target.closest('input, textarea, dialog[open]') !== null;

/** Puts the scenes and the interface around them together. */
export const Game = () => {
    const { timeline, isLost } = useBeltStream();
    const store = useSyncFactory(timeline);
    const viewport = useViewport();
    const [open, setOpen] = useState<Open | null>(null);
    const [isWarehouseOpen, setIsWarehouseOpen] = useState(false);
    const close = useCallback(() => setOpen(null), []);
    const openBox = useCallback((eventId: number) => setOpen({ kind: 'box', eventId }), []);

    const look = useCallback((side: 'left' | 'right') => {
        setIsWarehouseOpen(side === 'right');
        setOpen(null);
    }, []);
    const swipe = useSideSwipe((side) => {
        if (!open || open.kind === 'box') look(side);
    });
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return;
            if (event.key === 'ArrowRight') look('right');
            if (event.key === 'ArrowLeft') look('left');
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [look]);

    return (
        <FactoryProvider store={store}>
            <main
                className="h-dvh touch-pan-y overflow-hidden"
                style={viewport ? ({ '--u': `${viewport.unit}px` } as CSSProperties) : undefined}
                {...swipe}
            >
                {viewport && (
                    <>
                        <FactoryScene
                            timeline={timeline}
                            viewport={viewport}
                            labelFont={tiny5.style.fontFamily}
                            isCovered={isWarehouseOpen}
                            onOpenBox={openBox}
                            onOpenLine={(position) => setOpen({ kind: 'line', position })}
                            onOpenPlace={(place) => setOpen({ kind: 'place', place })}
                            onOpenNewLine={() => setOpen({ kind: 'newLine' })}
                        />
                        <WarehouseScene
                            timeline={timeline}
                            viewport={viewport}
                            labelFont={tiny5.style.fontFamily}
                            isOpen={isWarehouseOpen}
                            onOpenBox={openBox}
                        />
                    </>
                )}
                <Hud
                    isLost={isLost}
                    isWarehouseOpen={isWarehouseOpen}
                    onToggleWarehouse={() => look(isWarehouseOpen ? 'left' : 'right')}
                    onOpenBox={openBox}
                />
                {open?.kind === 'box' && <EventCard key={open.eventId} id={open.eventId} onClose={close} />}
                {open?.kind === 'line' && <LineDialog position={open.position} onClose={close} />}
                {open?.kind === 'place' && <MachineDialog place={open.place} onClose={close} />}
                {open?.kind === 'newLine' && <NewLineDialog onClose={close} />}
            </main>
        </FactoryProvider>
    );
};
