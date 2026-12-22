'use client';

import { goodsInside, hasMachine, lineStop, NOTIFIER, PACKER, placesOf, recipeOf } from '@my-app/engine';
import type { FactoryMachine, FactoryState, Stack } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import { GoodsIcon } from '@/entities/belt-event';
import { useGoodsName } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { useMachineText } from '../hooks/useMachineText';
import type { MachineProps } from '../model/dialog-props';

/** How many of these the machine needs before something comes out. */
const neededOf = (machine: FactoryMachine, { type }: Stack): number =>
    machine.kind === 'combiner' ? recipeOf(machine.recipe).parts.find((part) => part.type === type)!.count : PACKER.boxes;

/** A packer further left has already closed everything into packs, and the scanner does not take them. */
const isBehindPacker = (factory: FactoryState, { kind, line, slot }: FactoryMachine): boolean =>
    kind === 'scanner' &&
    hasMachine(factory, 'packer', line) &&
    factory.machines.some((one) => one.kind === 'packer' && one.line === line && one.slot < slot);

/** A bought machine: what it does, how it is doing now and what waits in it. */
export const MachineInfo = ({ machine, factory, isConnected, onConnect }: MachineProps & { machine: FactoryMachine }) => {
    const t = useTranslations('machine');
    const tLine = useTranslations('line');
    const textOf = useMachineText();
    const nameOf = useGoodsName();
    const format = useFormatter();
    const { kind } = machine;
    const time = format.dateTime(Date.UTC(2000, 0, 1, NOTIFIER.digestHour), { timeStyle: 'short', timeZone: 'UTC' });
    const inside = goodsInside(factory, machine);
    const stops = placesOf(machine).flatMap(({ line }) => {
        const under = factory.lines.find(({ position }) => position === line);
        const reason = under && lineStop(factory, under);
        return reason ? [{ line, reason }] : [];
    });
    return (
        <>
            <p>{textOf(kind)}</p>
            {kind === 'notifier' && <p className="text-sm">{t('notifierLimits', { max: NOTIFIER.instantPerDay, time })}</p>}
            <div className="flex flex-col gap-2 bg-steel-shade p-3">
                <h3 className="font-semibold">{t('now')}</h3>
                {stops.map(({ line, reason }) => (
                    <p key={line} className="text-money">
                        {t('stopped', { line, reason: tLine(reason) })}
                    </p>
                ))}
                {(kind === 'packer' || kind === 'combiner') &&
                    (inside.length === 0 ? (
                        <p>{t('empty')}</p>
                    ) : (
                        <ul className="flex flex-col gap-1">
                            {inside.map((stack) => (
                                <li key={`${stack.type} ${stack.scanned}`} className="flex items-center gap-3">
                                    <GoodsIcon type={stack.type} scanned={stack.scanned} />
                                    {t(kind === 'packer' ? 'waiting' : 'inTray', {
                                        name: nameOf(stack),
                                        count: stack.count,
                                        boxes: neededOf(machine, stack),
                                    })}
                                </li>
                            ))}
                        </ul>
                    ))}
                {machine.kind === 'scanner' && <p>{t(machine.readyAt > factory.settledAt ? 'scannerBusy' : 'scannerFree')}</p>}
                {isBehindPacker(factory, machine) && <p className="text-money">{t('behindPacker')}</p>}
                {kind === 'notifier' && <p className={isConnected ? '' : 'text-money'}>{t(isConnected ? 'connected' : 'notConnected')}</p>}
                {kind === 'notifier' && !isConnected && (
                    <Button className="self-start" onClick={onConnect}>
                        {t('connect')}
                    </Button>
                )}
            </div>
        </>
    );
};
