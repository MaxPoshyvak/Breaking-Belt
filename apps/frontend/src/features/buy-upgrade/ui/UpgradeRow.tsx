'use client';

import { armPerMinute, findLine, lineBeltPercent, TRUCK, upgradeCost, WAREHOUSE } from '@my-app/engine';
import type { FactoryState, UpgradeRequest } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { BuyButton, useFactory } from '@/entities/factory';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useBuyUpgrade } from '../hooks/useBuyUpgrade';

const levelOf = (factory: FactoryState, upgrade: UpgradeRequest): number => {
    if (upgrade.kind === 'warehouse') return factory.warehouseLevel;
    if (upgrade.kind === 'truck') return factory.truckLevel;
    if (upgrade.kind === 'lineBelt') return factory.lineBeltLevel;
    const line = findLine(factory, upgrade.line);
    return upgrade.kind === 'arm' ? line.armLevel : line.filterLevel;
};

/** What a thing can do now, what it will do after the next step, and the button to buy that step. */
export const UpgradeRow = ({ upgrade }: { upgrade: UpgradeRequest }) => {
    const t = useTranslations('upgrade');
    const factory = useFactory()?.factory;
    const { buy, isPending, errorCode } = useBuyUpgrade();
    if (!factory) return null;

    const valueAt = (level: number): string => {
        switch (upgrade.kind) {
            case 'arm':
                return t('armValue', { rate: armPerMinute(level) });
            case 'filter':
                return t('filterValue', { level });
            case 'warehouse':
                return t('slots', { count: WAREHOUSE.slots[level - 1] ?? 0 });
            case 'truck':
                return t('slots', { count: TRUCK.slots[level - 1] ?? 0 });
            case 'lineBelt':
                return t('lineBeltValue', { times: lineBeltPercent(level) / 100 });
        }
    };
    const level = levelOf(factory, upgrade);
    const cost = upgradeCost(factory, upgrade);
    const nextText =
        upgrade.kind === 'filter' ? t(`filterNext.${level === 1 ? 2 : 3}`) : t('next', { value: valueAt(level + 1) });
    return (
        <section>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div>
                    <h3 className="font-semibold">{t(upgrade.kind)}</h3>
                    <p>{valueAt(level)}</p>
                    {cost !== null && <p className="text-money">{nextText}</p>}
                </div>
                <BuyButton cost={cost} isPending={isPending} onBuy={() => buy(upgrade)} label={t(upgrade.kind)} />
            </div>
            {upgrade.kind === 'lineBelt' && <p className="mt-1 text-sm">{t('lineBeltText')}</p>}
            <ErrorText code={errorCode} />
        </section>
    );
};
