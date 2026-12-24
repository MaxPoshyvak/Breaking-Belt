'use client';

import { ARM, armPerMinute, FILTER, findLine, LINE_BELT, lineBeltPercent, TRUCK, upgradeCost, WAREHOUSE } from '@my-app/engine';
import type { FactoryState } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { UpgradeCard, useFactory, type LineOrFactoryUpgrade } from '@/entities/factory';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useBuyUpgrade } from '../hooks/useBuyUpgrade';
import { UpgradePicture } from './UpgradePicture';

const levelOf = (factory: FactoryState, upgrade: LineOrFactoryUpgrade): number => {
    if (upgrade.kind === 'warehouse') return factory.warehouseLevel;
    if (upgrade.kind === 'truck') return factory.truckLevel;
    if (upgrade.kind === 'lineBelt') return factory.lineBeltLevel;
    const line = findLine(factory, upgrade.line);
    return upgrade.kind === 'arm' ? line.armLevel : line.filterLevel;
};

const LEVELS: Record<LineOrFactoryUpgrade['kind'], number> = {
    arm: ARM.perMinute.length,
    filter: FILTER.levels,
    warehouse: WAREHOUSE.slots.length,
    truck: TRUCK.slots.length,
    lineBelt: LINE_BELT.speedPercent.length,
};

/** What a thing can do now, what it will do after the next step, and the button to buy that step. */
export const UpgradeRow = ({ upgrade }: { upgrade: LineOrFactoryUpgrade }) => {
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
        <UpgradeCard
            picture={<UpgradePicture kind={upgrade.kind} />}
            name={t(upgrade.kind)}
            level={level}
            max={LEVELS[upgrade.kind]}
            value={valueAt(level)}
            next={nextText}
            note={upgrade.kind === 'lineBelt' ? t('lineBeltText') : undefined}
            cost={cost}
            isPending={isPending}
            onBuy={() => buy(upgrade)}
        >
            <ErrorText code={errorCode} />
        </UpgradeCard>
    );
};
