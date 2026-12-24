'use client';

import { lineStop, placesOf } from '@my-app/engine';
import type { FactoryMachine, FactoryState } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { Note } from '@/shared/ui/Note';

/** Why a line of this machine brings nothing now. */
export const MachineStops = ({ machine, factory }: { machine: FactoryMachine; factory: FactoryState }) => {
    const t = useTranslations('machine');
    const tLine = useTranslations('line');
    return placesOf(machine).map(({ line }) => {
        const under = factory.lines.find(({ position }) => position === line);
        const reason = under && lineStop(factory, under);
        return (
            reason && (
                <Note key={line} kind="warning">
                    {t('stopped', { line, reason: tLine(reason) })}
                </Note>
            )
        );
    });
};
