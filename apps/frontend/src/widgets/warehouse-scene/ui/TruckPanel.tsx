'use client';

import { isTruckHere, pickBest } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import type { FactorySnapshot } from '@/entities/factory';
import { EMPTY_LOAD, loadSlots, type Load } from '@/features/sell-boxes';
import { Button } from '@/shared/ui/Button';
import { Plate } from '@/shared/ui/Plate';
import { Countdown } from './Countdown';
import { SellButton } from './SellButton';

interface Props {
    /** Without the boxes on the counter of the black market. */
    snapshot: FactorySnapshot;
    load: Load;
    onChange: (load: Load) => void;
    onChoose: () => void;
}

/** The buttons under the truck. While it is away, there is nothing to load. */
export const TruckPanel = ({ snapshot, load, onChange, onChoose }: Props) => {
    const t = useTranslations('warehouse');
    const { factory, multipliers } = snapshot;
    if (!isTruckHere(factory, factory.settledAt)) {
        return (
            <Plate className="px-4 py-2.5">
                <Countdown left={factory.truckReadyAt - factory.settledAt} />
            </Plate>
        );
    }
    const best = pickBest(factory, multipliers, 'truck');
    return (
        <div className="flex flex-col gap-2">
            <SellButton via="truck" snapshot={snapshot} load={load} onSold={() => onChange(EMPTY_LOAD)} />
            <div className="flex gap-2">
                <Button disabled={best.length === 0} onClick={() => onChange({ ...EMPTY_LOAD, stacks: best })}>
                    {t('loadBest')}
                </Button>
                <Button aria-haspopup="dialog" onClick={onChoose}>
                    {t('byHand')}
                </Button>
            </div>
            {best.length === 0 && factory.stacks.length > 0 && loadSlots(load) === 0 && <p className="text-sm">{t('allOrdered')}</p>}
        </div>
    );
};
