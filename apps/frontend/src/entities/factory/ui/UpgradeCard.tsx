'use client';

import type { UpgradeRequest } from '@my-app/types';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { BuyButton } from './BuyButton';

/** Upgrades of a single machine are bought in its own window. */
export type MachineUpgrade = Extract<UpgradeRequest, { kind: 'scannerSpeed' | 'machineFilter' }>;
export type LineOrFactoryUpgrade = Exclude<UpgradeRequest, MachineUpgrade>;

/** Size of the picture, in art pixels. */
export const UPGRADE_PICTURE = { width: 48, height: 40 };

/** One lamp for every level. The lamps of the bought ones shine. */
const Level = ({ level, max }: { level: number; max: number }) => (
    <span role="img" aria-label={useTranslations('upgrade')('level', { level, max })} className="flex gap-1">
        {Array.from({ length: max }, (_, index) => (
            <span key={index} className={`h-2.5 w-3.5 border-u border-ink ${index < level ? 'bg-money' : 'bg-steel-light'}`} />
        ))}
    </span>
);

interface Props {
    picture: ReactNode;
    name: string;
    /** Left out when there is only one step. */
    level?: number;
    max?: number;
    /** What the thing can do now. */
    value: string;
    /** What it will do after the next step. */
    next?: string;
    note?: string;
    cost: number | null;
    isPending: boolean;
    onBuy: () => void;
    /** Under the button, for an error. */
    children?: ReactNode;
}

/** A thing that can get better, with the button that buys the next step. */
export const UpgradeCard = ({ picture, name, level, max, value, next, note, cost, isPending, onBuy, children }: Props) => (
    <section className="flex flex-col gap-2 bg-steel-shade p-3">
        <div className="flex items-start gap-3">
            {picture}
            <div className="flex min-w-0 grow flex-col gap-1">
                <div className="mb-0.5 flex flex-col gap-1.5">
                    <h3 className="text-lg leading-tight font-semibold">{name}</h3>
                    {level !== undefined && max !== undefined && <Level level={level} max={max} />}
                </div>
                <p>{value}</p>
                {next && cost !== null && <p className="text-money">{next}</p>}
            </div>
        </div>
        {note && <p className="text-sm">{note}</p>}
        <div className="mt-auto flex justify-end">
            <BuyButton cost={cost} isPending={isPending} onBuy={onBuy} label={name} isRow />
        </div>
        {children}
    </section>
);
