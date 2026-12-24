'use client';

import { freePlaces, goodsInside, machineRefund, machineUpgradesCost, nextMachineCost } from '@my-app/engine';
import type { FactoryMachine } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import type { PixelIconName } from '@/shared/ui/pixel-icons';
import type { MachineProps } from '../model/dialog-props';

interface ActionProps {
    icon: PixelIconName;
    name: string;
    /** What it costs or brings. */
    note: string;
    disabled?: boolean;
    onClick: () => void;
}

const Action = ({ icon, name, note, ...props }: ActionProps) => (
    <Button icon={icon} className="px-3 text-left low:px-2.5 low:py-1 low:text-sm max-sm:flex-1 max-sm:justify-start max-sm:px-2.5" {...props}>
        <span className="flex flex-col leading-tight low:flex-row low:items-baseline low:gap-2">
            {name}
            <span className="text-sm font-normal text-rivet low:text-xs">{note}</span>
        </span>
    </Button>
);

/**
 * What can be done with any machine: move it or take it away. The place for a move is chosen in the factory itself.
 * Taking away asks once more, because buying the machine again costs more.
 */
export const MachineActions = ({ machine, factory, actions, onMove, onClose }: MachineProps & { machine: FactoryMachine }) => {
    const t = useTranslations('machine');
    const money = useMoney();
    const [isAsking, setIsAsking] = useState(false);
    const refund = machineRefund(factory, machine);
    const hasGoods = goodsInside(factory, machine).length > 0;
    if (isAsking) {
        const without = { ...factory, machines: factory.machines.filter((one) => one !== machine) };
        const again = (nextMachineCost(without, machine.kind) ?? 0) + machineUpgradesCost(machine);
        return (
            <div role="alert" className="flex grow flex-wrap items-center gap-x-4 gap-y-2 low:contents">
                <p className="min-w-60 flex-1 low:basis-full low:text-sm low:leading-tight">
                    {refund > 0 ? t('removeText', { refund: money(refund), cost: money(again) }) : t('removeFreeText')}
                    {hasGoods && ` ${t('removeGoods')}`}
                </p>
                <div className="flex flex-wrap gap-2">
                    <Button autoFocus onClick={() => setIsAsking(false)}>
                        {t('keep')}
                    </Button>
                    <Button icon="remove" disabled={actions.isPending} onClick={() => actions.remove(machine, onClose)}>
                        {refund > 0 ? t('removeSure', { refund: money(refund) }) : t('removeSureFree')}
                    </Button>
                </div>
            </div>
        );
    }
    const canMove = freePlaces(factory, machine).length > 0;
    return (
        // On a phone on its side the button that saves stands in the same row, and the text goes under all of them.
        <div className="flex grow flex-col gap-2 low:contents">
            <div className="flex gap-2">
                <Action
                    icon="move"
                    name={t('move')}
                    note={t(canMove ? 'moveFree' : 'nowhere')}
                    disabled={!canMove}
                    onClick={() => onMove({ line: machine.line, slot: machine.slot })}
                />
                <Action
                    icon="remove"
                    name={t('remove')}
                    note={refund > 0 ? t('refund', { amount: money(refund) }) : t('removeAnyTime')}
                    onClick={() => setIsAsking(true)}
                />
            </div>
            {machine.kind === 'packer' && hasGoods && canMove && <p className="text-sm low:order-last low:basis-full">{t('movePackerText')}</p>}
        </div>
    );
};
