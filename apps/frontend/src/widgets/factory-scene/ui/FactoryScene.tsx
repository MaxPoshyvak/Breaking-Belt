'use client';

import { EVENT_TYPES } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { BeltTimeline } from '@/entities/belt-event';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import type { FactoryScene as Scene, TypeLabels } from '../lib/createFactoryScene';

interface Props {
    timeline: BeltTimeline;
    viewport: Viewport;
    /** Font of the signs inside the scene. */
    labelFont: string;
    onOpenBox: (eventId: number) => void;
}

const STEPS: Record<string, 1 | -1> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

export const FactoryScene = ({ timeline, viewport, labelFont, onOpenBox }: Props) => {
    const host = useRef<HTMLDivElement>(null);
    const scene = useRef<Scene | null>(null);
    const [announced, setAnnounced] = useState('');
    const t = useTranslations('scene');
    const tType = useTranslations('eventType');

    const readLabels = (): TypeLabels =>
        Object.fromEntries(EVENT_TYPES.map((type) => [type, tType(type)])) as TypeLabels;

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
            viewport,
            labels: readLabels(),
            labelFont,
            calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        });
    });
    const syncScene = useEffectEvent((created: Scene) => {
        created.resize(viewport);
        created.setLabels(readLabels());
    });

    useEffect(() => {
        let isGone = false;
        const element = host.current;
        if (!element) return;
        void create(element).then((created) => {
            if (isGone) return created.destroy();
            scene.current = created;
            // The window or the language may have changed while Pixi was loading.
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
    }, [tType]);

    const pointOf = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY });

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const point = pointOf(event);
        scene.current?.setPointer(point);
        event.currentTarget.style.cursor = scene.current?.boxAt(point) ? 'pointer' : '';
    };

    const onPointerDown = (event: PointerEvent) => {
        const box = scene.current?.boxAt(pointOf(event));
        if (box) onOpenBox(box.eventId);
    };

    const onKeyDown = (event: KeyboardEvent) => {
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

    return (
        <>
            <div
                ref={host}
                role="application"
                tabIndex={0}
                aria-label={t('label')}
                className="fixed inset-0 overflow-hidden -outline-offset-2"
                onPointerMove={onPointerMove}
                onPointerLeave={() => scene.current?.setPointer(null)}
                onPointerDown={onPointerDown}
                onKeyDown={onKeyDown}
                onBlur={() => scene.current?.clearPick()}
            />
            <p className="sr-only" aria-live="polite">
                {announced}
            </p>
        </>
    );
};
