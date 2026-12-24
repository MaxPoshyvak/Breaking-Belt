'use client';

import { upgradeCost, type FilteredMachine } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { GoodsTile } from '@/entities/belt-event';
import { UPGRADE_PICTURE, UpgradeCard, useGoodsName } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Note } from '@/shared/ui/Note';
import { PixelPicture } from '@/shared/ui/PixelPicture';
import type { useMachineFilter } from '../hooks/useMachineFilter';
import { drawFilterPicture } from '../lib/upgrade-pictures';
import type { MachineProps } from '../model/dialog-props';
import { FILTER_GROUPS, switchType } from '../model/machine-filter';

type Props = Pick<MachineProps, 'factory' | 'actions'> & { machine: FilteredMachine; choice: ReturnType<typeof useMachineFilter> };

/** What a scanner or a packer takes. Until the filter is bought, only what it would do and its price. */
export const MachineFilterCard = ({ machine, factory, actions, choice }: Props) => {
    const t = useTranslations('machineFilter');
    if (choice.isBought) return <FilterForm machine={machine} choice={choice} />;
    const upgrade = { kind: 'machineFilter', line: machine.line, slot: machine.slot } as const;
    return (
        <UpgradeCard
            picture={<PixelPicture draw={drawFilterPicture} {...UPGRADE_PICTURE} />}
            name={t('name')}
            value={t('offer')}
            cost={upgradeCost(factory, upgrade)}
            isPending={actions.isPending}
            onBuy={() => actions.upgrade(upgrade)}
        />
    );
};

const FilterForm = ({ machine, choice }: Pick<Props, 'machine' | 'choice'>) => {
    const t = useTranslations('machineFilter');
    const nameOf = useGoodsName();
    const titleId = useId();
    const { formId, filter, change, save } = choice;
    return (
        <form id={formId} aria-labelledby={titleId} onSubmit={save}>
            <Card title={t(`title.${machine.kind}`)} titleId={titleId}>
                <div role="group" aria-labelledby={titleId} className="flex flex-wrap gap-2">
                    {(['only', 'except'] as const).map((mode) => (
                        <Button key={mode} aria-pressed={filter.mode === mode} className="tile" onClick={() => change({ ...filter, mode })}>
                            {t(mode)}
                        </Button>
                    ))}
                </div>
                {FILTER_GROUPS.map(({ name, types }) => (
                    <div key={name} role="group" aria-labelledby={`${titleId}-${name}`} className="flex flex-col gap-2 bg-steel p-2.5">
                        <h4 id={`${titleId}-${name}`} className="font-semibold">
                            {t(name)}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                            {types.map((type) => (
                                <GoodsTile
                                    key={type}
                                    type={type}
                                    name={nameOf({ type })}
                                    isOn={filter.types.includes(type)}
                                    onPick={() => change(switchType(filter, type))}
                                />
                            ))}
                        </div>
                    </div>
                ))}
            </Card>
        </form>
    );
};

/** Stands at the end of the window, like every button that saves. */
export const ApplyMachineFilter = ({ choice }: Pick<Props, 'choice'>) => {
    const t = useTranslations('machineFilter');
    const { formId, filter, isApplied, isEmpty, canSave } = choice;
    return (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2 max-sm:w-full max-sm:justify-start">
            <div role="status" className="text-sm">
                {isApplied && <Note kind="done">{t('applied')}</Note>}
                {isEmpty && <Note kind="warning">{t('empty')}</Note>}
                {!isApplied && filter.mode === 'except' && filter.types.length === 0 && <p className="text-rivet">{t('everything')}</p>}
            </div>
            <Button type="submit" form={formId} className="py-2.5 text-money low:py-1.5 max-sm:w-full" disabled={!canSave}>
                {t('apply')}
            </Button>
        </div>
    );
};
