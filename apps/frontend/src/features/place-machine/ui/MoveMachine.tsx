'use client';

import { freePlaces } from '@my-app/engine';
import type { FactoryMachine } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/Button';
import type { MachineProps } from '../model/dialog-props';

/** Starts the move. The place is chosen in the factory itself. */
export const MoveMachine = ({ machine, factory, onMove }: MachineProps & { machine: FactoryMachine }) => {
    const t = useTranslations('machine');
    if (freePlaces(factory, machine).length === 0) return <p>{t('nowhere')}</p>;
    return (
        <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => onMove({ line: machine.line, slot: machine.slot })}>{t('move')}</Button>
            <p className="flex-1 max-sm:flex-auto">{t(machine.kind === 'packer' ? 'movePackerText' : 'moveText')}</p>
        </div>
    );
};
