'use client';

import { goodsInside, machineRefund, nextMachineCost } from '@my-app/engine';
import type { FactoryMachine } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import type { MachineProps } from '../model/dialog-props';

/** Takes the machine away for a part of its price. Asks once more, because buying it again costs more. */
export const RemoveMachine = ({ machine, factory, actions, onClose }: MachineProps & { machine: FactoryMachine }) => {
    const t = useTranslations('machine');
    const money = useMoney();
    const [isAsking, setIsAsking] = useState(false);
    const refund = machineRefund(factory, machine.kind);
    const without = { ...factory, machines: factory.machines.filter((one) => one !== machine) };
    const again = nextMachineCost(without, machine.kind) ?? 0;
    return (
        <>
            <h3 className="font-semibold">{t('remove')}</h3>
            <p>
                {refund > 0 ? t('removeText', { refund: money(refund), cost: money(again) }) : t('removeFreeText')}
                {goodsInside(factory, machine).length > 0 && ` ${t('removeGoods')}`}
            </p>
            {isAsking ? (
                <div className="flex flex-wrap gap-2">
                    <Button autoFocus disabled={actions.isPending} onClick={() => actions.remove(machine, onClose)}>
                        {refund > 0 ? t('removeSure', { refund: money(refund) }) : t('removeSureFree')}
                    </Button>
                    <Button onClick={() => setIsAsking(false)}>{t('keep')}</Button>
                </div>
            ) : (
                <Button className="self-start" onClick={() => setIsAsking(true)}>
                    {t('remove')}
                </Button>
            )}
        </>
    );
};
