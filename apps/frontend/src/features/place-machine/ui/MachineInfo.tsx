'use client';

import { canFilter, goodsInside, isSameStack, NOTIFIER, PACKER, packKeyOf } from '@my-app/engine';
import type { FactoryMachine, FactoryState } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { DialogFooter } from '@/shared/ui/DialogFooter';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Note } from '@/shared/ui/Note';
import { useMachineFilter } from '../hooks/useMachineFilter';
import { useMachineText } from '../hooks/useMachineText';
import type { MachineProps } from '../model/dialog-props';
import { MachineActions } from './MachineActions';
import { MachineBanner } from './MachineBanner';
import { ApplyMachineFilter, MachineFilterCard } from './MachineFilterCard';
import { MachineStops } from './MachineStops';
import { MachineStore } from './MachineStore';
import { MachineStores } from './MachineStores';
import { ScannerSpeed } from './ScannerSpeed';
import { StoreActions } from './StoreActions';

type SimpleMachine = Exclude<FactoryMachine, { kind: 'combiner' }>;

/** A packer further left has already closed everything into packs, and the scanner does not take them. */
const isBehindPacker = (factory: FactoryState, { kind, line, slot }: SimpleMachine): boolean =>
    kind === 'scanner' &&
    factory.machines.some((one) => one.kind === 'packer' && one.line === line && one.slot < slot && !one.filter?.types.length);

/** What waits in a packer. A shelf that has stopped filling can be sent to the warehouse. */
const PackerStore = ({ packer, factory, actions }: Pick<MachineProps, 'factory' | 'actions'> & { packer: SimpleMachine }) => {
    const t = useTranslations('machine');
    const inside = goodsInside(factory, packer);
    return (
        <Card title={t('store')}>
            {inside.length === 0 && <p>{t('empty')}</p>}
            {inside.length > 0 && (
                <MachineStores>
                    {inside.map(({ type, scanned, count }) => {
                        const goods = packKeyOf({ type, scanned });
                        const place = { line: packer.line, slot: packer.slot };
                        const stock = factory.stacks.find((one) => isSameStack(one, { type, scanned, packed: false }))?.count ?? 0;
                        return (
                            <MachineStore
                                key={goods}
                                type={type}
                                scanned={scanned}
                                count={count}
                                places={PACKER.boxes}
                                action={
                                    <StoreActions
                                        type={type}
                                        scanned={scanned}
                                        canAdd={!actions.isPending && stock > 0}
                                        canTake={!actions.isPending}
                                        onAdd={() => actions.feedShelf(place, goods)}
                                        onTake={() => actions.emptyShelf(place, goods)}
                                    />
                                }
                            >
                                <span className="block">{t('untilPack', { count: PACKER.boxes - count })}</span>
                                <span className="block text-rivet">{t('inWarehouse', { count: stock })}</span>
                            </MachineStore>
                        );
                    })}
                </MachineStores>
            )}
        </Card>
    );
};

/** What the machine does. A packer also shows what waits in it, and it and the scanner have their upgrades on the right. */
export const MachineInfo = ({ machine, isConnected, onConnect, ...props }: MachineProps & { machine: SimpleMachine }) => {
    const { factory, actions } = props;
    const t = useTranslations('machine');
    const { textOf } = useMachineText();
    const format = useFormatter();
    const choice = useMachineFilter(machine, actions);
    const { kind } = machine;
    const time = format.dateTime(Date.UTC(2000, 0, 1, NOTIFIER.digestHour), { timeStyle: 'short', timeZone: 'UTC' });
    const about = (
        <Card>
            <MachineBanner kind={kind} />
            <p>{textOf(kind, machine.kind === 'scanner' ? machine.speedLevel : undefined)}</p>
            {kind === 'notifier' && <p className="text-sm">{t('notifierLimits', { max: NOTIFIER.instantPerDay, time })}</p>}
            <MachineStops machine={machine} factory={factory} />
            {isBehindPacker(factory, machine) && <Note kind="warning">{t('behindPacker')}</Note>}
        </Card>
    );
    const footer = (
        <DialogFooter>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <MachineActions {...props} isConnected={isConnected} onConnect={onConnect} machine={machine} />
                {choice.isBought && <ApplyMachineFilter choice={choice} />}
            </div>
            <ErrorText code={actions.errorCode} />
        </DialogFooter>
    );
    if (!canFilter(machine)) {
        return (
            <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {about}
                    <Card title={t('now')}>
                        <Note kind={isConnected ? 'done' : 'warning'}>{t(isConnected ? 'connected' : 'notConnected')}</Note>
                        {!isConnected && (
                            <Button icon="telegram" className="self-start" onClick={onConnect}>
                                {t('connect')}
                            </Button>
                        )}
                    </Card>
                </div>
                {footer}
            </>
        );
    }
    const own =
        machine.kind === 'scanner' ? (
            <ScannerSpeed scanner={machine} factory={factory} actions={actions} />
        ) : (
            <PackerStore packer={machine} factory={factory} actions={actions} />
        );
    // The filter is tall once it is bought, so everything else moves to the left of it.
    return (
        <>
            <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[22rem_minmax(0,1fr)]">
                <div className="flex min-w-0 flex-col gap-3">
                    {about}
                    {choice.isBought && own}
                </div>
                <div className="flex min-w-0 flex-col gap-3">
                    {!choice.isBought && own}
                    {/* Many shelves on a phone would push the offer far down. */}
                    <div className={choice.isBought ? '' : 'phone:order-first'}>
                        <MachineFilterCard machine={machine} factory={factory} actions={actions} choice={choice} />
                    </div>
                </div>
            </div>
            {footer}
        </>
    );
};
