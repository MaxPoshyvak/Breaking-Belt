'use client';

import type { SaleVia } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import type { FactorySnapshot } from '@/entities/factory';
import { LoadPicker, loadSlots, type Load } from '@/features/sell-boxes';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';

interface Props {
    via: SaleVia;
    snapshot: FactorySnapshot;
    load: Load;
    /** Places in the truck. The black market has no limit. */
    places: number;
    onChange: (load: Load) => void;
    onClose: () => void;
}

/** Lays boxes out with counters instead of the mouse. */
export const SaleDialog = ({ via, snapshot, load, places, onChange, onClose }: Props) => {
    const t = useTranslations('warehouse.sale');
    const titleId = useId();
    return (
        <Dialog modal titleId={titleId} onClose={onClose} className="m-auto w-140 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {t(via === 'truck' ? 'truckTitle' : 'marketTitle')}
            </h2>
            {via === 'truck' && <p>{t('places', { used: loadSlots(load), total: places })}</p>}
            <LoadPicker snapshot={snapshot} load={load} places={places} onChange={onChange} />
            <Button className="mt-2 self-end" onClick={onClose}>
                {t('done')}
            </Button>
        </Dialog>
    );
};
