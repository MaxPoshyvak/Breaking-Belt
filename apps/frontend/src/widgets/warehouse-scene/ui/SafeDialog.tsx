'use client';

import { SAFE_PLACES } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { GoodsIcon } from '@/entities/belt-event';
import type { FactorySnapshot } from '@/entities/factory';
import { useHangBox } from '@/features/hang-box';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';

interface Props {
    snapshot: FactorySnapshot;
    canLoad: boolean;
    onLook: (eventId: number) => void;
    onMove: (eventId: number, to: 'truck' | 'market') => void;
    /** The box is on the wall of the museum now. */
    onHung: () => void;
    onClose: () => void;
}

/** The open safe: what is inside and where it can go. */
export const SafeDialog = ({ snapshot: { factory, safeDetails }, canLoad, onLook, onMove, onHung, onClose }: Props) => {
    const t = useTranslations('warehouse');
    const tType = useTranslations('eventType');
    const titleId = useId();
    const { hangUp, isPending, errorCode } = useHangBox();
    return (
        <Dialog modal titleId={titleId} title={`${t('safe')} ${factory.safe.length}/${SAFE_PLACES}`} onClose={onClose} className="m-auto w-180 max-w-[calc(100vw-2rem)]">
            {factory.safe.length === 0 && <p>{t('safeEmpty')}</p>}
            {factory.safe.map(({ eventId, type }) => (
                <section key={eventId} className="flex flex-col gap-3 bg-steel-shade p-3">
                    <div className="flex items-center gap-4">
                        <GoodsIcon type={type} scale={4} />
                        <div className="min-w-0">
                            <h3 className="font-semibold wrap-anywhere text-money">
                                {safeDetails.find((item) => item.eventId === eventId)?.title ?? tType(type)}
                            </h3>
                            <p className="text-sm">{tType(type)}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button icon="look" onClick={() => onLook(eventId)}>{t('look')}</Button>
                        <Button icon="truck" disabled={!canLoad} onClick={() => onMove(eventId, 'truck')}>
                            {t('toTruck')}
                        </Button>
                        <Button icon="market" onClick={() => onMove(eventId, 'market')}>{t('toMarket')}</Button>
                        <Button icon="frame" disabled={isPending} onClick={() => hangUp(eventId, onHung)}>
                            {t('toMuseum')}
                        </Button>
                    </div>
                </section>
            ))}
            {factory.safe.length > 0 && <p className="text-sm">{t('museumHint')}</p>}
            <ErrorText code={errorCode} />
        </Dialog>
    );
};
