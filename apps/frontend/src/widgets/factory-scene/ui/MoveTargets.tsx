'use client';

import type { MachinePlace } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type FocusEvent } from 'react';
import type { MoveTarget } from '../lib/move-targets';
import { sceneArea } from './scene-area';

interface Props {
    targets: readonly MoveTarget[];
    from: MachinePlace;
    isCombiner: boolean;
    isPending: boolean;
    onPut: (place: MachinePlace) => void;
    onCancel: () => void;
    /** The picture shows the machine in the place under the mouse or in focus. */
    onOver: (place: MachinePlace | null) => void;
}

/** Real buttons over the places that fit the carried machine, so it can also be moved with the keyboard. */
export const MoveTargets = ({ targets, from, isCombiner, isPending, onPut, onCancel, onOver }: Props) => {
    const t = useTranslations('scene');
    const own = useRef<HTMLButtonElement>(null);
    // The window has just closed. The keyboard starts from the place where the machine stands.
    useEffect(() => own.current?.focus({ preventScroll: true }), []);
    return targets.map(({ place, left, top, width, height }) => {
        const isOwn = place.line === from.line && place.slot === from.slot;
        const where = { position: place.line, lower: place.line + 1, slot: place.slot };
        return (
            <button
                key={`${place.line} ${place.slot}`}
                ref={isOwn ? own : undefined}
                type="button"
                aria-label={isOwn ? t('leaveHere') : t(isCombiner ? 'putHereTwo' : 'putHere', where)}
                aria-disabled={isPending}
                className="absolute cursor-grabbing outline-none"
                style={sceneArea(left, top, width, height)}
                // A finger has no way to point: the machine moves only after a tap.
                onPointerEnter={({ pointerType }) => pointerType === 'mouse' && onOver(place)}
                onPointerLeave={({ pointerType }) => pointerType === 'mouse' && onOver(null)}
                onFocus={(event: FocusEvent) => event.currentTarget.matches(':focus-visible') && onOver(place)}
                onBlur={() => onOver(null)}
                onClick={() => {
                    if (isPending) return;
                    if (isOwn) return onCancel();
                    onOver(place);
                    onPut(place);
                }}
            />
        );
    });
};
