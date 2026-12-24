'use client';

import { machineAt } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useFactory } from '@/entities/factory';
import { canNotify, useMe } from '@/entities/user';
import { Dialog } from '@/shared/ui/Dialog';
import { DialogFooter } from '@/shared/ui/DialogFooter';
import { ErrorText } from '@/shared/ui/ErrorText';
import { usePlaceMachine } from '../hooks/usePlaceMachine';
import type { MachineProps } from '../model/dialog-props';
import { CombinerForm } from './CombinerForm';
import { MachineActions } from './MachineActions';
import { MachineInfo } from './MachineInfo';
import { MachineOffers } from './MachineOffers';

type Props = Pick<MachineProps, 'place' | 'onConnect' | 'onOpenLine' | 'onMove' | 'onClose'>;

const WIDTH = { choice: 'w-200', combiner: 'w-264', packer: 'w-200', scanner: 'w-200', notifier: 'w-200' } as const;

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
            title={t(kind ?? 'title')}
            onClose={props.onClose}
            className={`m-auto max-w-[calc(100vw-2rem)] ${WIDTH[kind ?? 'choice']}`}
        >
            {kind === 'combiner' && (
                <CombinerForm
                    key={String(Boolean(machine))}
                    {...content}
                    combiner={machine?.kind === 'combiner' ? machine : null}
                    onBack={() => setIsCombinerChosen(false)}
                />
            )}
            {machine && machine.kind !== 'combiner' && (
                <>
                    <MachineInfo {...content} machine={machine} />
                    <DialogFooter>
                        <MachineActions {...content} machine={machine} />
                        <ErrorText code={actions.errorCode} />
                    </DialogFooter>
                </>
            )}
            {kind === null && (
                <>
                    <MachineOffers {...content} onChooseCombiner={() => setIsCombinerChosen(true)} />
                    <ErrorText code={actions.errorCode} />
                </>
            )}
        </Dialog>
    );
};
