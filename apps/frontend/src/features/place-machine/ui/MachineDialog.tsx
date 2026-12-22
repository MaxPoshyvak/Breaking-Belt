'use client';

import { findLine, hasPacker, LINES, nextPackerCost, PACKER } from '@my-app/engine';
import type { FactoryState, MachinePlace } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { BuyButton, useFactory } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';
import { usePlaceMachine } from '../hooks/usePlaceMachine';

interface Props {
    place: MachinePlace;
    onClose: () => void;
}

const isSamePlace = (a: MachinePlace, b: MachinePlace) => a.line === b.line && a.slot === b.slot;

/** Free places a packer can move to. */
const freePlaces = ({ lines, machines }: FactoryState, from: MachinePlace): MachinePlace[] =>
    lines
        .filter(({ position, filterLevel }) => filterLevel >= PACKER.filterLevel || position === from.line)
        .filter(({ position }) => position === from.line || !machines.some(({ line }) => line === position))
        .flatMap(({ position }) =>
            Array.from({ length: LINES.machineSlots }, (_, index) => ({ line: position, slot: index + 1 })),
        )
        .filter((place) => !machines.some((machine) => isSamePlace(machine, place)));

const BuyPacker = ({ place, factory, onClose }: Props & { factory: FactoryState }) => {
    const t = useTranslations('machine');
    const { buyPacker, isPending, errorCode } = usePlaceMachine();
    const cost = nextPackerCost(factory);
    const obstacle =
        findLine(factory, place.line).filterLevel < PACKER.filterLevel
            ? t('needsFilter', { level: PACKER.filterLevel })
            : hasPacker(factory, place.line)
              ? t('onLine')
              : cost === null
                ? t('allBought')
                : null;
    return (
        <>
            <h3 className="font-semibold">{t('packer')}</h3>
            <p>{t('packerText', { boxes: PACKER.boxes, percent: PACKER.pricePercent })}</p>
            <ErrorText code={errorCode} />
            {obstacle ? (
                <p className="text-money">{obstacle}</p>
            ) : (
                <div className="self-end">
                    <BuyButton
                        cost={cost}
                        isPending={isPending}
                        onBuy={() => buyPacker(place, onClose)}
                        label={t('packer')}
                    />
                </div>
            )}
        </>
    );
};

const MovePacker = ({ place, factory, onClose }: Props & { factory: FactoryState }) => {
    const t = useTranslations('machine');
    const tType = useTranslations('eventType');
    const { move, isPending, errorCode } = usePlaceMachine();
    const waiting = Object.entries(findLine(factory, place.line).packBuffer) as [Parameters<typeof tType>[0], number][];
    const places = freePlaces(factory, place);
    return (
        <>
            {waiting.map(([type, count]) => (
                <p key={type}>
                    {tType(type)}. {t('waiting', { count, boxes: PACKER.boxes })}
                </p>
            ))}
            <p>{t('moveText')}</p>
            <ErrorText code={errorCode} />
            <div className="flex flex-wrap gap-2">
                {places.map((to) => (
                    <Button key={`${to.line} ${to.slot}`} disabled={isPending} onClick={() => move(place, to, onClose)}>
                        {t('place', { position: to.line, slot: to.slot })}
                    </Button>
                ))}
            </div>
        </>
    );
};

/** Opens for one place on a line: buys a machine for it, or moves the one that stands there. */
export const MachineDialog = ({ place, onClose }: Props) => {
    const t = useTranslations('machine');
    const titleId = useId();
    const factory = useFactory()?.factory;
    if (!factory) return null;
    const isTaken = factory.machines.some((machine) => isSamePlace(machine, place));
    const Content = isTaken ? MovePacker : BuyPacker;
    return (
        <Dialog modal titleId={titleId} onClose={onClose} className="m-auto w-112 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {isTaken ? t('moveTitle') : t('title')}
            </h2>
            <Content place={place} factory={factory} onClose={onClose} />
            <Button className="mt-2 self-start" onClick={onClose}>
                {t('close')}
            </Button>
        </Dialog>
    );
};
