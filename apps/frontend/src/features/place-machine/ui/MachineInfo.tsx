'use client';

import { goodsInside, hasMachine, NOTIFIER, PACKER } from '@my-app/engine';
import type { FactoryMachine, FactoryState } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Note } from '@/shared/ui/Note';
import { useMachineText } from '../hooks/useMachineText';
import type { MachineProps } from '../model/dialog-props';
import { MachineBanner } from './MachineBanner';
import { MachineStops } from './MachineStops';
import { MachineStore } from './MachineStore';

type SimpleMachine = Exclude<FactoryMachine, { kind: 'combiner' }>;

/** A packer further left has already closed everything into packs, and the scanner does not take them. */
const isBehindPacker = (factory: FactoryState, { kind, line, slot }: SimpleMachine): boolean =>
    kind === 'scanner' &&
    hasMachine(factory, 'packer', line) &&
    factory.machines.some((one) => one.kind === 'packer' && one.line === line && one.slot < slot);

/** A machine without settings: what it does on the left, how it is doing now and what waits in it on the right. */
export const MachineInfo = ({ machine, factory, isConnected, onConnect }: MachineProps & { machine: SimpleMachine }) => {
    const t = useTranslations('machine');
    const { textOf } = useMachineText();
    const format = useFormatter();
    const { kind } = machine;
    const time = format.dateTime(Date.UTC(2000, 0, 1, NOTIFIER.digestHour), { timeStyle: 'short', timeZone: 'UTC' });
    const inside = goodsInside(factory, machine);
    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Card>
                <MachineBanner kind={kind} />
                <p>{textOf(kind)}</p>
                {kind === 'notifier' && <p className="text-sm">{t('notifierLimits', { max: NOTIFIER.instantPerDay, time })}</p>}
            </Card>
            <Card title={t(kind === 'packer' ? 'store' : 'now')}>
                <MachineStops machine={machine} factory={factory} />
                {kind === 'packer' && inside.length === 0 && <p>{t('empty')}</p>}
                {kind === 'packer' && inside.length > 0 && (
                    <ul className="flex flex-wrap gap-3">
                        {inside.map(({ type, scanned, count }) => (
                            <MachineStore key={`${type} ${scanned}`} type={type} scanned={scanned} count={count} places={PACKER.boxes}>
                                {t('untilPack', { count: PACKER.boxes - count })}
                            </MachineStore>
                        ))}
                    </ul>
                )}
                {machine.kind === 'scanner' && <p>{t(machine.readyAt > factory.settledAt ? 'scannerBusy' : 'scannerFree')}</p>}
                {isBehindPacker(factory, machine) && <Note kind="warning">{t('behindPacker')}</Note>}
                {kind === 'notifier' && (
                    <Note kind={isConnected ? 'done' : 'warning'}>{t(isConnected ? 'connected' : 'notConnected')}</Note>
                )}
                {kind === 'notifier' && !isConnected && (
                    <Button icon="telegram" className="self-start" onClick={onConnect}>
                        {t('connect')}
                    </Button>
                )}
            </Card>
        </div>
    );
};
