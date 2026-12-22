'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { EventDetails } from '@/entities/belt-event';
import { useFactory } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';

export const EventCard = ({ id, onClose }: { id: number; onClose: () => void }) => {
    const t = useTranslations('event');
    const titleId = useId();
    const kept = useFactory()?.safeDetails.find(({ eventId }) => eventId === id);
    return (
        <Dialog
            titleId={titleId}
            onClose={onClose}
            className="fixed z-30 top-[calc(var(--spacing-hud)+0.75rem)] right-4 left-auto m-0 w-96 max-w-[calc(100vw-2rem)]"
        >
            <EventDetails id={id} titleId={titleId} kept={kept} />
            <Button className="mt-1 self-end" onClick={onClose}>
                {t('close')}
            </Button>
        </Dialog>
    );
};
