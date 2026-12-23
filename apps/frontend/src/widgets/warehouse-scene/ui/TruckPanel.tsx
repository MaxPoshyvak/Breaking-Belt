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
    /** On a phone the truck is on the left, and the buttons go around it. */
    isAround: boolean;
}

/** The buttons under the truck. While it is away, there is nothing to load. */
export const TruckPanel = ({ snapshot, load, onChange, onChoose, isAround }: Props) => {
    const t = useTranslations('warehouse');
    const { factory, multipliers } = snapshot;
    if (!isTruckHere(factory, factory.settledAt)) {
        return (
            <Plate className={`px-4 py-2.5 ${isAround ? 'mt-[calc(var(--u)*110)]' : ''}`}>
                <Countdown left={factory.truckReadyAt - factory.settledAt} />
            </Plate>
        );
    }
    const best = pickBest(factory, multipliers, 'truck');
    return (
        <div className={isAround ? 'flex flex-col-reverse gap-1.5' : 'flex flex-col gap-2'}>
            <SellButton via="truck" snapshot={snapshot} load={load} onSold={() => onChange(EMPTY_LOAD)} />
            <div className={isAround ? 'ml-[calc(var(--u)*196)] flex min-h-[calc(var(--u)*106)] flex-col gap-1.5 *:px-2' : 'flex gap-2 phone:text-sm'}>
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
