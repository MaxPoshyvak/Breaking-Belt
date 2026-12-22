'use client';

import { totalValue } from '@my-app/engine';
import type { SaleVia } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import type { FactorySnapshot } from '@/entities/factory';
import { LoadPicker, loadSlots, loadStacks, useSellBoxes, type Load } from '@/features/sell-boxes';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';

interface Props {
    via: SaleVia;
    snapshot: FactorySnapshot;
    load: Load;
    /** Places in the truck. The black market has no limit. */
    places: number;
    /** The truck may be away: then boxes can be chosen but not sent. */
    canSell: boolean;
    onChange: (load: Load) => void;
    onSold: () => void;
    onClose: () => void;
}

/** Chooses boxes with counters and sells them. Works without the mouse. */
export const SaleDialog = ({ via, snapshot, load, places, canSell, onChange, onSold, onClose }: Props) => {
    const t = useTranslations('warehouse.sale');
    const money = useMoney();
    const titleId = useId();
    const { sell, isPending, errorCode } = useSellBoxes();
    const used = loadSlots(load);
    const amount = totalValue(loadStacks(load, snapshot.factory), snapshot.multipliers, via);
    return (
        <Dialog modal titleId={titleId} onClose={onClose} className="m-auto w-140 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {t(via === 'truck' ? 'truckTitle' : 'marketTitle')}
            </h2>
            {via === 'truck' && <p>{t('places', { used, total: places })}</p>}
            <LoadPicker snapshot={snapshot} load={load} places={places} onChange={onChange} />
            <ErrorText code={errorCode} />
            <div className="mt-2 flex justify-end gap-2">
                <Button onClick={onClose}>{t(via === 'truck' ? 'done' : 'cancel')}</Button>
                {canSell && used > 0 && (
                    <Button className="text-money" disabled={isPending} onClick={() => sell({ via, ...load }, onSold)}>
                        {t('sell', { amount: money(amount) })}
                    </Button>
                )}
            </div>
        </Dialog>
    );
};
