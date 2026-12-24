'use client';

import {
    armCooldownMs,
    BASE_MULTIPLIERS,
    freeSlots,
    lineBeltPercent,
    LINES,
    lineStop,
    machineAt,
    nextLineCost,
    PACKER,
    partProblems,
    partsOf,
    scanCooldownMs,
} from '@my-app/engine';
import { GOODS_TYPES, type Combiner, type FactoryLine, type FactoryState } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { goodsKey, lineSpeed } from '@/entities/belt-event';
import { useFilterName, usePriceTag, type FactorySnapshot } from '@/entities/factory';
import { useMoney } from '@/shared/hooks/useMoney';
import type { SceneModel } from '../lib/createFactoryScene';
import type { LineModel, MachineModel } from '../lib/line-view';

const combinerModel = (factory: FactoryState, combiner: Combiner, line: number): MachineModel => {
    const [first, second] = partsOf(combiner).map(({ type, count, line: from }, index) => ({
        type,
        need: count,
        has: combiner.trays[index]!,
        from,
    })) as [Tray, Tray];
    const isFull = freeSlots(factory) <= 0;
    return {
        kind: 'combiner',
        isLower: line !== combiner.line,
        state: isFull ? 'stopped' : partProblems(factory, combiner).length > 0 ? 'waiting' : 'working',
        trays: first.from < second.from ? [first, second] : [second, first],
        product: combiner.recipe,
        isOutputUp: combiner.isOutputUp,
    };
};
type Tray = Extract<MachineModel, { kind: 'combiner' }>['trays'][number] & { from: number };

const machineModel = (factory: FactoryState, line: FactoryLine, slot: number, isNotifierOn: boolean): MachineModel | null => {
    const machine = machineAt(factory, { line: line.position, slot });
    switch (machine?.kind) {
        case undefined:
            return null;
        case 'packer':
            return { kind: 'packer', waiting: line.packBuffer, size: PACKER.boxes };
        case 'notifier':
            return { kind: 'notifier', isOn: isNotifierOn };
        case 'scanner':
            return { kind: 'scanner', restMs: scanCooldownMs(machine.speedLevel), readyAt: machine.readyAt };
        case 'combiner':
            return combinerModel(factory, machine, line.position);
    }
};

/** Turns the factory into ready texts and flags, so the scene needs no rules of the game. */
export const useSceneModel = (snapshot: FactorySnapshot | null, isNotifierOn: boolean): SceneModel => {
    const factory = snapshot?.factory;
    const t = useTranslations('scene');
    const tagOf = usePriceTag(snapshot?.multipliers ?? BASE_MULTIPLIERS);
    const filterName = useFilterName();
    const money = useMoney();

    const lineModel = (line: FactoryLine): LineModel => {
        const stop = lineStop(factory!, line);
        return {
            position: line.position,
            label: filterName(line.filter),
            // Several names do not fit on a sign, so there are pictures of the boxes.
            pictures:
                line.filter.kind === 'custom' && line.filter.types.length > 1
                    ? { types: line.filter.types, words: line.filter.keywords.join(', ') }
                    : null,
            stopLabel: stop === null ? null : t(stop === 'full' ? 'stopped' : 'waiting'),
            stopReason: stop && t(stop === 'full' ? 'stoppedWhy' : 'waitingWhy'),
            isStopped: stop === 'full',
            armLevel: line.armLevel,
            cooldownMs: armCooldownMs(line.armLevel),
            speed: lineSpeed(lineBeltPercent(factory!.lineBeltLevel)),
            slots: Array.from({ length: LINES.machineSlots }, (_, index) => machineModel(factory!, line, index + 1, isNotifierOn)),
        };
    };
    const cost = factory ? nextLineCost(factory) : null;
    const kinds = GOODS_TYPES.flatMap((type) =>
        [false, true].flatMap((scanned) => [false, true].map((packed) => ({ type, scanned, packed }))),
    );
    return {
        goodsTags: Object.fromEntries(kinds.map((goods) => [goodsKey(goods), tagOf(goods)])),
        newLineLabel: cost === null ? null : `+ ${t('newLine', { cost: money(cost) })}`,
        lines: (factory?.lines ?? []).map(lineModel),
    };
};
