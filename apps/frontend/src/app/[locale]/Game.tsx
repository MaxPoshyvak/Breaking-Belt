'use client';

import type { MachinePlace } from '@my-app/types';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useBeltStream } from '@/entities/belt-event';
import { FactoryProvider, useSyncFactory } from '@/entities/factory';
import { NewLineDialog } from '@/features/buy-upgrade';
import { MachineDialog } from '@/features/place-machine';
import { SignInDialog, type SignInReason } from '@/features/sign-in';
import { useDesktops, type Side } from '@/shared/hooks/useDesktops';
import { useViewport } from '@/shared/lib/pixi/useViewport';
import { useSoundSetting } from '@/shared/lib/sound';
import { AwayReport } from '@/widgets/away-report';
import { EventCard } from '@/widgets/event-card';
import { FactoryScene } from '@/widgets/factory-scene';
import { FirstVisit } from '@/widgets/first-visit';
import { Hud } from '@/widgets/hud';
import { LineDialog } from '@/widgets/line-dialog';
import { MuseumDialog } from '@/widgets/museum';
import { OrdersDialog } from '@/widgets/orders-dialog';
import { WarehouseScene } from '@/widgets/warehouse-scene';
import { galmuri } from './fonts';
import { useGameSounds } from './useGameSounds';

type Open =
    | { kind: 'box'; eventId: number; /** The box is in the lower half of the screen. */ isLow: boolean }
    | { kind: 'line'; position: number }
    | { kind: 'place'; place: MachinePlace }
    | { kind: 'move'; from: MachinePlace }
    | { kind: 'newLine' }
    | { kind: 'orders' }
    | { kind: 'museum' }
    | { kind: 'signIn'; reason: SignInReason };

const isTyping = (target: EventTarget | null) =>
    target instanceof Element && target.closest('input, textarea, dialog[open]') !== null;

/** Puts the scenes and the interface around them together. */
export const Game = () => {
    const { timeline, isLost } = useBeltStream();
    const store = useSyncFactory(timeline);
    const viewport = useViewport();
    const [open, setOpen] = useState<Open | null>(null);
    const { track, side, isMoving, go, gestures } = useDesktops(!open || open.kind === 'box');
    const isWarehouse = side === 'right';
    const isFirstVisit = !useSoundSetting().isChosen;
    useGameSounds(isWarehouse ? 'warehouse' : 'factory');
    const isCarrying = open?.kind === 'move';
    const close = useCallback(() => setOpen(null), []);
    const openSignIn = useCallback((reason: SignInReason) => setOpen({ kind: 'signIn', reason }), []);
    const openOrders = useCallback(() => setOpen({ kind: 'orders' }), []);
    const openMuseum = useCallback(() => setOpen({ kind: 'museum' }), []);
    const openBox = useCallback((eventId: number, isLow = false) => setOpen({ kind: 'box', eventId, isLow }), []);

    const look = useCallback(
        (to: Side) => {
            go(to);
            setOpen(null);
        },
        [go],
    );
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.altKey || event.ctrlKey || event.metaKey || isCarrying || isTyping(event.target)) return;
            if (event.key === 'ArrowRight') look('right');
            if (event.key === 'ArrowLeft') look('left');
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [look, isCarrying]);

    return (
        <FactoryProvider store={store}>
            <main
                className="relative h-dvh touch-pan-y overflow-hidden"
                style={viewport ? ({ '--u': `${viewport.unit}px` } as CSSProperties) : undefined}
                {...gestures}
            >
                {viewport && (
                    <div ref={track} className="absolute inset-0">
                        <FactoryScene
                            timeline={timeline}
                            viewport={viewport}
                            labelFont={galmuri.style.fontFamily}
                            isAway={isWarehouse}
                            isPaused={isWarehouse && !isMoving}
                            moving={open?.kind === 'move' ? open.from : null}
                            openBox={open?.kind === 'box' ? open.eventId : null}
                            onMoveEnd={close}
                            onOpenBox={openBox}
                            onOpenLine={(position) => setOpen({ kind: 'line', position })}
                            onOpenPlace={(place) => setOpen({ kind: 'place', place })}
                            onOpenNewLine={() => setOpen({ kind: 'newLine' })}
                        />
                        <div className="absolute inset-y-0 left-full w-full">
                            <WarehouseScene
                                timeline={timeline}
                                viewport={viewport}
                                labelFont={galmuri.style.fontFamily}
                                isAway={!isWarehouse}
                                isPaused={!isWarehouse && !isMoving}
                                onOpenBox={openBox}
                                onOpenOrders={openOrders}
                                onOpenMuseum={openMuseum}
                            />
                        </div>
                    </div>
                )}
                <Hud
                    isLost={isLost}
                    isWarehouseOpen={isWarehouse}
                    isMoving={open?.kind === 'move'}
                    onToggleWarehouse={() => look(isWarehouse ? 'left' : 'right')}
                    onOpenBox={openBox}
                    onOpenSignIn={openSignIn}
                    onOpenOrders={openOrders}
                />
                <AwayReport isWaiting={isFirstVisit} />
                {isFirstVisit && <FirstVisit />}
                {open?.kind === 'box' && <EventCard key={open.eventId} id={open.eventId} isAtTop={open.isLow} onClose={close} />}
                {open?.kind === 'line' && <LineDialog position={open.position} onClose={close} />}
                {open?.kind === 'place' && (
                    <MachineDialog
                        place={open.place}
                        onConnect={() => openSignIn('notifier')}
                        onOpenLine={(position) => setOpen({ kind: 'line', position })}
                        onMove={(from) => setOpen({ kind: 'move', from })}
                        onClose={close}
                    />
                )}
                {open?.kind === 'orders' && <OrdersDialog onClose={close} />}
                {open?.kind === 'museum' && <MuseumDialog onSignIn={() => openSignIn('save')} onClose={close} />}
                {open?.kind === 'newLine' && <NewLineDialog onClose={close} />}
                {open?.kind === 'signIn' && <SignInDialog reason={open.reason} onClose={close} />}
            </main>
        </FactoryProvider>
    );
};
