'use client';

import { ARM, armPerMinute, FILTER, findLine, LINE_BELT, lineBeltPercent, TRUCK, upgradeCost, WAREHOUSE } from '@my-app/engine';
import type { FactoryState, UpgradeRequest } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { BuyButton, useFactory } from '@/entities/factory';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useBuyUpgrade } from '../hooks/useBuyUpgrade';
import { UpgradePicture } from './UpgradePicture';

const levelOf = (factory: FactoryState, upgrade: UpgradeRequest): number => {
    if (upgrade.kind === 'warehouse') return factory.warehouseLevel;
    if (upgrade.kind === 'truck') return factory.truckLevel;
    if (upgrade.kind === 'lineBelt') return factory.lineBeltLevel;
    const line = findLine(factory, upgrade.line);
    return upgrade.kind === 'arm' ? line.armLevel : line.filterLevel;
};

const LEVELS: Record<UpgradeRequest['kind'], number> = {
    arm: ARM.perMinute.length,
    filter: FILTER.levels,
    warehouse: WAREHOUSE.slots.length,
    truck: TRUCK.slots.length,
    lineBelt: LINE_BELT.speedPercent.length,
};

/** One lamp for every level. The lamps of the bought ones shine. */
const Level = ({ level, max }: { level: number; max: number }) => (
    <span role="img" aria-label={useTranslations('upgrade')('level', { level, max })} className="flex gap-1">
        {Array.from({ length: max }, (_, index) => (
            <span key={index} className={`h-2.5 w-3.5 border-u border-ink ${index < level ? 'bg-money' : 'bg-steel-light'}`} />
        ))}
    </span>
);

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
        <section className="flex flex-col gap-2 bg-steel-shade p-3">
            <div className="flex items-start gap-3">
                <UpgradePicture kind={upgrade.kind} />
                <div className="flex min-w-0 grow flex-col gap-1">
                    <div className="mb-0.5 flex flex-col gap-1.5">
                        <h3 className="text-lg leading-tight font-semibold">{t(upgrade.kind)}</h3>
                        <Level level={level} max={LEVELS[upgrade.kind]} />
                    </div>
                    <p>{valueAt(level)}</p>
                    {cost !== null && <p className="text-money">{nextText}</p>}
                </div>
            </div>
            {upgrade.kind === 'lineBelt' && <p className="text-sm">{t('lineBeltText')}</p>}
            <div className="mt-auto flex justify-end">
                <BuyButton cost={cost} isPending={isPending} onBuy={() => buy(upgrade)} label={t(upgrade.kind)} isRow />
            </div>
            <ErrorText code={errorCode} />
        </section>
    );
};
