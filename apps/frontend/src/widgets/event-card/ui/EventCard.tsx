'use client';

import { useId } from 'react';
import { EventDetails } from '@/entities/belt-event';
import { useFactory } from '@/entities/factory';
import { Dialog } from '@/shared/ui/Dialog';

interface Props {
    id: number;
    /** On a phone the card takes half of the screen: the one where the box is not. */
    isAtTop: boolean;
    onClose: () => void;
}

export const EventCard = ({ id, isAtTop, onClose }: Props) => {
    const titleId = useId();
    const kept = useFactory()?.safeDetails.find(({ eventId }) => eventId === id);
    return (
        <Dialog
            titleId={titleId}
            onClose={onClose}
            className={`fixed z-30 top-[calc(var(--spacing-hud)+0.75rem)] right-4 left-auto m-0 w-96 max-w-[calc(100vw-2rem)] phone:max-h-[calc(100dvh-4.5rem)] max-sm:right-2 max-sm:left-2 max-sm:max-h-[50dvh] max-sm:w-auto ${
                isAtTop ? 'max-sm:top-[calc(var(--spacing-hud)+0.5rem)]' : 'max-sm:top-auto max-sm:bottom-[calc(var(--spacing-tabs)+0.5rem)]'
            }`}
        >
            <EventDetails id={id} titleId={titleId} kept={kept} />
        </Dialog>
    );
};
