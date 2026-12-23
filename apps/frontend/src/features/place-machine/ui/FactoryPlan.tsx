'use client';

import { isSamePlace, LINES, machineAt } from '@my-app/engine';
import type { FactoryState, MachineKind, MachinePlace } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useFilterName } from '@/entities/factory';

interface Props {
    factory: FactoryState;
    /** Places of the machine that is chosen now. */
    marked: readonly MachinePlace[];
}

/** The same colors as in the scene. */
const COLOR: Record<MachineKind, string> = {
    packer: 'bg-[#c49638]',
    notifier: 'bg-[#687896]',
    scanner: 'bg-[#537d81]',
    combiner: 'bg-[#8d4431]',
};

/** A small map of the lines and their machines, so it is clear which places are meant. */
export const FactoryPlan = ({ factory, marked }: Props) => {
    const t = useTranslations('machine');
    const filterName = useFilterName();
    return (
        <div aria-hidden className="flex flex-col gap-1 bg-steel-shade p-3 text-sm max-sm:p-2">
            {factory.lines.map(({ position, filter }) => (
                <div key={position} className="flex items-center gap-3 max-sm:gap-1.5">
                    <span className="w-44 truncate max-sm:w-28">{t('planLine', { position, filter: filterName(filter) })}</span>
                    {Array.from({ length: LINES.machineSlots }, (_, index) => {
                        const place = { line: position, slot: index + 1 };
                        const machine = machineAt(factory, place);
                        const isMarked = marked.some((one) => isSamePlace(one, place));
                        return (
                            <span
                                key={index}
                                className={`h-6 min-w-0 flex-1 truncate px-1.5 text-center text-xs leading-6 ${
                                    machine ? `${COLOR[machine.kind]} text-white` : ''
                                } ${
                                    isMarked
                                        ? 'bg-notice outline-2 outline-money'
                                        : machine
                                          ? ''
                                          : 'outline-1 -outline-offset-1 outline-rivet outline-dashed'
                                }`}
                            >
                                {machine ? t(machine.kind) : ''}
                            </span>
                        );
                    })}
                </div>
            ))}
        </div>
    );
};
