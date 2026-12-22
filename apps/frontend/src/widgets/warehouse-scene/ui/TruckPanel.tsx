'use client';

import { isTruckHere, pickBest, totalValue } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { FactorySnapshot } from '@/entities/factory';
import { UpgradeRow } from '@/features/buy-upgrade';
import { EMPTY_LOAD, loadSlots, loadStacks, useSellBoxes, type Load } from '@/features/sell-boxes';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Plate } from '@/shared/ui/Plate';
import { Countdown } from './Countdown';

interface Props {
    snapshot: FactorySnapshot;
    load: Load;
    onChange: (load: Load) => void;
    onChoose: () => void;
    /** Shown above the upgrade of the truck. */
    children?: ReactNode;
}

/** The buttons under the truck. */
export const TruckPanel = ({ snapshot: { factory, multipliers, isSaved }, load, onChange, onChoose, children }: Props) => {
    const t = useTranslations('warehouse');
    const money = useMoney();
    const { sell, isPending, errorCode } = useSellBoxes();
    const isHere = isTruckHere(factory, factory.settledAt);
    const isEmpty = loadSlots(load) === 0;
    const amount = totalValue(loadStacks(load, factory), multipliers, 'truck');
    const loadBest = () => onChange({ ...EMPTY_LOAD, stacks: pickBest(factory, multipliers, 'truck') });
    return (
        <div className="flex flex-col gap-3">
            {isHere ? (
                <Button
                    className="py-2.5 text-lg text-money"
                    disabled={isEmpty || isPending}
                    onClick={() => sell({ via: 'truck', ...load }, () => onChange(EMPTY_LOAD))}
                >
                    {isEmpty ? t('sendEmpty') : t('send', { amount: money(amount) })}
                </Button>
            ) : (
                <Plate className="px-4 py-2.5">
                    <Countdown left={factory.truckReadyAt - factory.settledAt} />
                </Plate>
            )}
            <div className="flex flex-wrap gap-2">
                <Button disabled={factory.stacks.length === 0 || isPending} onClick={loadBest}>
                    {t('loadBest')}
                </Button>
                <Button aria-haspopup="dialog" disabled={isPending} onClick={onChoose}>
                    {t('byHand')}
                </Button>
            </div>
            <ErrorText code={errorCode} />
            <p>{t('help')}</p>
            {children}
            <Plate className="px-4 py-3">
                <UpgradeRow upgrade={{ kind: 'truck' }} />
            </Plate>
            {isSaved && <p className="text-sm">{t('guest')}</p>}
        </div>
    );
};
