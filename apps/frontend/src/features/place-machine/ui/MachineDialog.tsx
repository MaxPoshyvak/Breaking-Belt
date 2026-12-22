'use client';

import { machineAt } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useFactory } from '@/entities/factory';
import { canNotify, useMe } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';
import { usePlaceMachine } from '../hooks/usePlaceMachine';
import type { MachineProps } from '../model/dialog-props';
import { CombinerForm } from './CombinerForm';
import { MachineInfo } from './MachineInfo';
import { MachineOffers } from './MachineOffers';
import { MoveMachine } from './MoveMachine';
import { RemoveMachine } from './RemoveMachine';

type Props = Pick<MachineProps, 'place' | 'onConnect' | 'onOpenLine' | 'onMove' | 'onClose'>;

/** Opens for one place on a line: offers machines for it, or shows the one that stands there. */
export const MachineDialog = (props: Props) => {
    const t = useTranslations('machine');
    const titleId = useId();
    const [isCombinerChosen, setIsCombinerChosen] = useState(false);
    const snapshot = useFactory();
    const me = useMe(snapshot?.isSaved ?? false);
    // Here and not in the parts below: they change places as soon as the machine stands, before the action ends.
    const actions = usePlaceMachine();
    if (!snapshot) return null;
    const { factory, multipliers } = snapshot;
    const machine = machineAt(factory, props.place);
    const content: MachineProps = { ...props, factory, multipliers, actions, isConnected: canNotify(me) };
    const kind = machine?.kind ?? (isCombinerChosen ? 'combiner' : null);
    return (
        <Dialog
            modal
            titleId={titleId}
            onClose={props.onClose}
            className={`m-auto max-w-[calc(100vw-2rem)] ${kind === 'combiner' ? 'w-160' : 'w-112'}`}
        >
            <h2 id={titleId} className="text-2xl font-semibold">
                {t(kind ?? 'title')}
            </h2>
            {machine && (
                <>
                    <MachineInfo {...content} machine={machine} />
                    <MoveMachine {...content} machine={machine} />
                </>
            )}
            {kind === 'combiner' && (
                <CombinerForm key={String(Boolean(machine))} {...content} combiner={machine?.kind === 'combiner' ? machine : null} />
            )}
            {machine ? (
                <RemoveMachine {...content} machine={machine} />
            ) : (
                kind === null && <MachineOffers {...content} onChooseCombiner={() => setIsCombinerChosen(true)} />
            )}
            <ErrorText code={actions.errorCode} />
            <div className="mt-2 flex gap-2">
                <Button onClick={props.onClose}>{t('close')}</Button>
                {!machine && isCombinerChosen && <Button onClick={() => setIsCombinerChosen(false)}>{t('back')}</Button>}
            </div>
        </Dialog>
    );
};
