'use client';

import { SAFE_PLACES } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import type { FactorySnapshot } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';

interface Props {
    snapshot: FactorySnapshot;
    canLoad: boolean;
    onLook: (eventId: number) => void;
    onMove: (eventId: number, to: 'truck' | 'market') => void;
    onClose: () => void;
}

/** The open safe: what is inside and where it can go. */
export const SafeDialog = ({ snapshot: { factory, safeDetails }, canLoad, onLook, onMove, onClose }: Props) => {
    const t = useTranslations('warehouse');
    const tType = useTranslations('eventType');
    const titleId = useId();
    return (
        <Dialog modal titleId={titleId} onClose={onClose} className="m-auto w-128 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {t('safe')} {factory.safe.length}/{SAFE_PLACES}
            </h2>
            {factory.safe.length === 0 && <p>{t('safeEmpty')}</p>}
            {factory.safe.map(({ eventId, type }) => (
                <section key={eventId} className="flex flex-col gap-2">
                    <h3 className="font-semibold wrap-anywhere text-money">
                        {safeDetails.find((item) => item.eventId === eventId)?.title ?? tType(type)}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={() => onLook(eventId)}>{t('look')}</Button>
                        <Button disabled={!canLoad} onClick={() => onMove(eventId, 'truck')}>
                            {t('toTruck')}
                        </Button>
                        <Button onClick={() => onMove(eventId, 'market')}>{t('toMarket')}</Button>
                    </div>
                </section>
            ))}
            <Button className="mt-2 self-end" onClick={onClose}>
                {t('sale.cancel')}
            </Button>
        </Dialog>
    );
};
