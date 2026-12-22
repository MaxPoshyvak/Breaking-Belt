'use client';

import type { MachinePlace } from '@my-app/types';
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
import type { BeltTimeline } from '@/entities/belt-event';
import { useFactory, useFactoryStore } from '@/entities/factory';
import { canNotify, useMe } from '@/entities/user';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import type { FactoryScene as Scene } from '../lib/createFactoryScene';
import { worldHeight } from '../lib/layout';
import { SceneButtons } from './SceneButtons';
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
    onOpenBox: (eventId: number) => void;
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
    onOpenBox,
    onOpenLine,
    onOpenPlace,
    onOpenNewLine,
}: Props) => {
    const host = useRef<HTMLDivElement>(null);
    const scene = useRef<Scene | null>(null);
    const [announced, setAnnounced] = useState('');
    const t = useTranslations('scene');
    const tType = useTranslations('eventType');
    const store = useFactoryStore();
    const snapshot = useFactory();
    const me = useMe(snapshot?.isSaved ?? false);
    // The lamp is not red while the answer is on its way.
    const model = useSceneModel(snapshot?.factory, !me || canNotify(me));
    // The factory changes at every belt slot, but the picture of the machines much more rarely.
    const modelKey = JSON.stringify(model);

    const create = useEffectEvent(async (element: HTMLDivElement) => {
        // Pixi draws text with the font as it is at that moment, so the font has to be here first.
        // If it can not be loaded, a factory with plain signs is better than no factory.
        const [{ createFactoryScene }] = await Promise.all([
            import('../lib/createFactoryScene'),
            document.fonts.load(`8px ${labelFont}`, 'AaҐґЇї').catch(() => []),
        ]);
        return createFactoryScene({
            host: element,
            timeline,
            source: store,
            viewport,
            model,
            labelFont,
            calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        });
    });
    const syncScene = useEffectEvent((created: Scene) => {
        created.resize(viewport);
        created.setModel(model);
        created.setPaused(isPaused);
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
        });
        return () => {
            isGone = true;
            scene.current?.destroy();
            scene.current = null;
        };
    }, []);

    useEffect(() => scene.current?.resize(viewport), [viewport]);
    useEffect(() => {
        if (scene.current) syncScene(scene.current);
    }, [modelKey]);
    useEffect(() => {
        scene.current?.setPaused(isPaused);
    }, [isPaused]);

    const pointOf = (event: MouseEvent) => ({ x: event.clientX, y: event.clientY });

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const isFree = event.target instanceof Element && !event.target.closest('button');
        scene.current?.setPointer(isFree ? pointOf(event) : null);
        event.currentTarget.style.cursor = isFree && scene.current?.boxAt(pointOf(event)) ? 'pointer' : '';
    };

    const onClick = (event: MouseEvent) => {
        if (event.target instanceof Element && event.target.closest('button')) return;
        const box = scene.current?.boxAt(pointOf(event));
        if (box) onOpenBox(box.eventId);
    };

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.target !== event.currentTarget) return;
        const step = STEPS[event.key];
        if (step) {
            event.preventDefault();
            const box = scene.current?.pick(step);
            if (box) setAnnounced(t('picked', { type: tType(box.type), title: box.title }));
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
                role="application"
                tabIndex={0}
                aria-label={t('label')}
                className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-none -outline-offset-2"
                onScroll={(event: UIEvent<HTMLDivElement>) =>
                    scene.current?.setScroll(event.currentTarget.scrollTop / viewport.unit)
                }
                onPointerMove={onPointerMove}
                onPointerLeave={() => scene.current?.setPointer(null)}
                onClick={onClick}
                onKeyDown={onKeyDown}
                onBlur={() => scene.current?.clearPick()}
            >
                <div
                    className="relative overflow-hidden"
                    style={{ height: Math.floor(worldHeight(rows, viewport.height) * viewport.unit) }}
                >
                    <SceneButtons
                        model={model}
                        onOpenLine={onOpenLine}
                        onOpenPlace={onOpenPlace}
                        onOpenNewLine={onOpenNewLine}
                        onActive={(target) => scene.current?.setActive(target)}
                    />
                </div>
            </div>
            <p className="sr-only" aria-live="polite">
                {announced}
            </p>
        </div>
    );
};
