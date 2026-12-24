'use client';

import { totalValue } from '@my-app/engine';
import type { SaleVia } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import type { FactorySnapshot } from '@/entities/factory';
import { LoadPicker, loadSlots, loadStacks, type Load } from '@/features/sell-boxes';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { DialogFooter } from '@/shared/ui/DialogFooter';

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
    const money = useMoney();
    const titleId = useId();
    return (
        <Dialog modal titleId={titleId} title={t(via === 'truck' ? 'truckTitle' : 'marketTitle')} onClose={onClose} className="m-auto w-160 max-w-[calc(100vw-2rem)]">
            <LoadPicker via={via} snapshot={snapshot} load={load} places={places} onChange={onChange} />
            <DialogFooter>
                <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1">
                    {via === 'truck' && <p>{t('places', { used: loadSlots(load), total: places })}</p>}
                    <p>
                        {t.rich('sum', {
                            amount: money(totalValue(loadStacks(load, snapshot.factory), snapshot.multipliers, via)),
                            money: (chunks) => <span className="font-semibold text-money tabular-nums">{chunks}</span>,
                        })}
                    </p>
                    <Button className="ml-auto py-2.5 text-money sm:ml-0 low:py-1.5" onClick={onClose}>
                        {t('done')}
                    </Button>
                </div>
            </DialogFooter>
        </Dialog>
    );
};
