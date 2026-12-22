'use client';

import { armCooldownMs, isLineStopped, LINES, nextLineCost, PACKER } from '@my-app/engine';
import { EVENT_TYPES, type FactoryState } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useFilterName } from '@/entities/factory';
import { useMoney } from '@/shared/hooks/useMoney';
import type { SceneModel } from '../lib/createFactoryScene';

/** The most boxes of one type that wait for the packer: the next pack to be ready. */
const longestWait = (buffer: FactoryState['lines'][number]['packBuffer']) => Math.max(0, ...Object.values(buffer));

/** Turns the factory into ready texts and flags, so the scene needs no rules of the game. */
export const useSceneModel = (factory: FactoryState | undefined, isNotifierOn: boolean): SceneModel => {
    const t = useTranslations('scene');
    const tType = useTranslations('eventType');
    const filterName = useFilterName();
    const money = useMoney();

    const cost = factory ? nextLineCost(factory) : null;
    return {
        typeLabels: Object.fromEntries(EVENT_TYPES.map((type) => [type, tType(type)])) as SceneModel['typeLabels'],
        newLineLabel: cost === null ? null : `+ ${t('newLine', { cost: money(cost) })}`,
        lines: (factory?.lines ?? []).map((line) => ({
            position: line.position,
            label: filterName(line.filter),
            stoppedLabel: isLineStopped(factory!, line) ? t('stopped') : null,
            cooldownMs: armCooldownMs(line.armLevel),
            slots: Array.from({ length: LINES.machineSlots }, (_, index) => {
                const machine = factory!.machines.find((one) => one.line === line.position && one.slot === index + 1);
                if (!machine) return null;
                return machine.kind === 'packer'
                    ? { kind: 'packer', waiting: `${longestWait(line.packBuffer)}/${PACKER.boxes}` }
                    : { kind: 'notifier', isOn: isNotifierOn };
            }),
        })),
    };
};
