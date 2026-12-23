'use client';

import type { EventType, MachinePlace } from '@my-app/types';
import { useTranslations } from 'next-intl';
import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
    type UIEvent,
} from 'react';
import { goodsKey, type BeltTimeline } from '@/entities/belt-event';
import { useFactory, useFactoryStore } from '@/entities/factory';
import { canNotify, useMe } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Plate } from '@/shared/ui/Plate';
import { LABEL } from '@/shared/lib/pixi/pixel-art';
import { seasonAt } from '@/shared/lib/season';
import { layoutKey, type Viewport } from '@/shared/lib/pixi/viewport';
import type { FactoryScene as Scene } from '../lib/createFactoryScene';
import { factoryLayout, worldHeight } from '../lib/layout';
import { MoveTargets } from './MoveTargets';
import { sceneArea } from './scene-area';
import { SceneButtons } from './SceneButtons';
import { useCarriedMachine } from './useCarriedMachine';
import { useSceneModel } from './useSceneModel';

interface Props {
    timeline: BeltTimeline;
    viewport: Viewport;
    /** Font of the signs inside the scene. */
    labelFont: string;
    /** The player looks at the warehouse, so nothing here can be pressed. */
    isAway: boolean;
    /** Out of sight completely: does not draw. */
    isPaused: boolean;
    /** The machine from this place is in the hands of the player. */
    moving: MachinePlace | null;
    /** The box whose card is open. */
    openBox: number | null;
    onMoveEnd: () => void;
    onOpenBox: (eventId: number, isLow?: boolean) => void;
    onOpenLine: (position: number) => void;
    onOpenPlace: (place: MachinePlace) => void;
    onOpenNewLine: () => void;
}

const STEPS: Record<string, 1 | -1> = { ArrowDown: 1, ArrowUp: -1 };

export const FactoryScene = ({
    timeline,
    viewport,
    labelFont,
    isAway,
    isPaused,
    moving,
    openBox,
    onMoveEnd,
    onOpenBox,
    onOpenLine,
    onOpenPlace,
    onOpenNewLine,
}: Props) => {
    const host = useRef<HTMLDivElement>(null);
    const scene = useRef<Scene | null>(null);
    const front = useRef<HTMLDivElement>(null);
    /** The last press came from a finger or a pen, not from the mouse. */
    const isTouch = useRef(false);
    const place = factoryLayout(viewport);
    const placeKey = layoutKey(viewport);
    const [announced, setAnnounced] = useState('');
    const t = useTranslations('scene');
    const tType = useTranslations('eventType');
    const store = useFactoryStore();
    const snapshot = useFactory();
    const me = useMe(snapshot?.isSaved ?? false);
    // The lamp is not red while the answer is on its way.
    const model = useSceneModel(snapshot, !me || canNotify(me));
    // The factory changes at every belt slot, but the picture of the machines much more rarely.
    const modelKey = JSON.stringify(model);

    const create = useEffectEvent(async (element: HTMLDivElement) => {
        // Pixi draws text with the font as it is at that moment, so the font has to be here first.
        // If it can not be loaded, a factory with plain signs is better than no factory.
        const [{ createFactoryScene }] = await Promise.all([
            import('../lib/createFactoryScene'),
            document.fonts.load(`${LABEL.size}px ${labelFont}`, 'AaҐґЇї').catch(() => []),
        ]);
        return createFactoryScene({
            host: element,
            timeline,
            source: store,
            viewport,
            model,
            labelFont,
            calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            season: seasonAt(Date.now()),
        });
    });
    const { carried, cancel } = useCarriedMachine(snapshot?.factory, moving, place, () => {
        onMoveEnd();
        // The buttons of the places are gone, so the keyboard goes back to the scene.
        front.current?.focus({ preventScroll: true });
    });
    const liftKey = JSON.stringify(carried?.lift ?? null);
    const syncLift = useEffectEvent(() => scene.current?.setMove(carried?.lift ?? null));

    const syncScene = useEffectEvent((created: Scene) => {
        created.resize(viewport);
        created.setModel(model);
        created.setPaused(isPaused);
        created.setScroll((front.current?.scrollTop ?? 0) / viewport.unit);
    });

    useEffect(() => {
        let isGone = false;
        const element = host.current;
        if (!element) return;
        void create(element).then((created) => {
            if (isGone) return created.destroy();
            scene.current = created;
            // The window, the language or the factory may have changed while Pixi was loading.
            syncScene(created);
            syncLift();
        });
        return () => {
            isGone = true;
            scene.current?.destroy();
            scene.current = null;
        };
    }, [placeKey]);

    useEffect(() => scene.current?.resize(viewport), [viewport]);
    useEffect(() => {
        if (scene.current) syncScene(scene.current);
    }, [modelKey]);
    useEffect(() => syncLift(), [liftKey]);
    useEffect(() => {
        scene.current?.setPaused(isPaused);
    }, [isPaused]);

    useEffect(() => {
        if (openBox === null) scene.current?.setTouched(null);
    }, [openBox]);

    const priceOf = (type: EventType) => model.goodsTags[goodsKey({ type, scanned: false, packed: false })]?.price ?? '';
    const pointOf = (event: MouseEvent) => ({ x: event.clientX, y: event.clientY });

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        // A finger that scrolls is not pointing at anything.
        if (event.pointerType !== 'mouse') return;
        if (carried) {
            scene.current?.setPointer(pointOf(event));
            return;
        }
        const isFree = event.target instanceof Element && !event.target.closest('button');
        scene.current?.setPointer(isFree ? pointOf(event) : null);
        event.currentTarget.style.cursor = isFree && scene.current?.boxAt(pointOf(event), false) ? 'pointer' : '';
    };

    const onClick = (event: MouseEvent) => {
        if (event.target instanceof Element && event.target.closest('button')) return;
        // A press next to all the places leaves the machine where it was.
        if (carried) return cancel();
        const box = scene.current?.boxAt(pointOf(event), isTouch.current);
        if (!box) return;
        if (isTouch.current) scene.current?.setTouched(box.eventId);
        onOpenBox(box.eventId, event.clientY > window.innerHeight / 2);
    };

    const onKeyDown = (event: KeyboardEvent) => {
        if (carried || event.target !== event.currentTarget) return;
        const step = STEPS[event.key];
        if (step) {
            event.preventDefault();
            const box = scene.current?.pick(step);
            if (box) setAnnounced(t('picked', { type: tType(box.type), price: priceOf(box.type), title: box.title }));
        } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            const box = scene.current?.picked();
            if (box) onOpenBox(box.eventId);
        }
    };

    const rows = model.lines.length + (model.newLineLabel === null ? 0 : 1);
    return (
        <div inert={isAway} className="absolute inset-0">
            <div ref={host} aria-hidden className="absolute inset-0 overflow-hidden" />
            {/* The page scrolls these buttons, and the picture under them follows. */}
            <div
                ref={front}
                role="application"
                tabIndex={0}
                aria-label={t('label')}
                className={`absolute inset-0 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-none -outline-offset-2 ${carried ? 'cursor-grabbing' : ''}`}
                onScroll={(event: UIEvent<HTMLDivElement>) =>
                    scene.current?.setScroll(event.currentTarget.scrollTop / viewport.unit)
                }
                onPointerDown={({ pointerType }) => {
                    isTouch.current = pointerType !== 'mouse';
                    // The mouse was here before, and its place means nothing now.
                    if (isTouch.current) scene.current?.setPointer(null);
                }}
                onPointerMove={onPointerMove}
                onPointerLeave={() => !carried && scene.current?.setPointer(null)}
                onClick={onClick}
                onKeyDown={onKeyDown}
                onBlur={() => scene.current?.clearPick()}
            >
                <div
                    className="relative overflow-hidden"
                    style={{ height: Math.floor(worldHeight(rows, viewport.height, place) * viewport.unit) }}
                >
                    <div className="absolute" style={sceneArea(-place.left, place.top, 0, 0)}>
                    {carried ? (
                        <MoveTargets
                            targets={carried.targets}
                            from={carried.from}
                            isCombiner={carried.kind === 'combiner'}
                            isPending={carried.isPending}
                            onPut={carried.put}
                            onCancel={cancel}
                            onOver={(place) => scene.current?.setMoveOver(place)}
                        />
                    ) : (
                        <SceneButtons
                            model={model}
                            layout={place}
                            isPhone={viewport.phone !== null}
                            onOpenLine={onOpenLine}
                            onOpenPlace={onOpenPlace}
                            onOpenNewLine={onOpenNewLine}
                            onActive={(target) => scene.current?.setActive(target)}
                        />
                    )}
                    </div>
                </div>
            </div>
            {carried && (
                <div className="absolute top-[calc(var(--spacing-hud)+0.75rem)] left-[calc(var(--u)*128)] z-10 max-sm:inset-x-2">
                    <Plate role="status" className="flex items-center justify-between gap-3 bg-notice px-4 py-2">
                        {carried.errorCode ? <ErrorText code={carried.errorCode} /> : <p className="font-semibold">{t('moveHint')}</p>}
                        <Button onClick={cancel}>{t('moveCancel')}</Button>
                    </Plate>
                </div>
            )}
            <p className="sr-only" aria-live="polite">
                {announced}
            </p>
        </div>
    );
};
