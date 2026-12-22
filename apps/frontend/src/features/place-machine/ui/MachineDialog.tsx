'use client';

import { findLine, hasMachine, LINES, machineFilterLevel, nextPackerCost, NOTIFIER, PACKER } from '@my-app/engine';
import type { FactoryState, MachineKind, MachinePlace } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import { useId } from 'react';
import { BuyButton, useFactory } from '@/entities/factory';
import { canNotify, useMe, useSignInProviders } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';
import { usePlaceMachine } from '../hooks/usePlaceMachine';

interface Props {
    place: MachinePlace;
    /** Opens the dialog that connects Telegram. */
    onConnect: () => void;
    onClose: () => void;
}
interface ContentProps extends Props {
    factory: FactoryState;
    /** Whether the bot can write to this player. */
    isConnected: boolean;
    actions: ReturnType<typeof usePlaceMachine>;
}

const isSamePlace = (a: MachinePlace, b: MachinePlace) => a.line === b.line && a.slot === b.slot;

/** Free places a machine can move to. */
const freePlaces = (factory: FactoryState, kind: MachineKind, from: MachinePlace): MachinePlace[] =>
    factory.lines
        .filter(
            ({ position, filterLevel }) =>
                position === from.line ||
                (filterLevel >= machineFilterLevel(kind) && !hasMachine(factory, kind, position)),
        )
        .flatMap(({ position }) =>
            Array.from({ length: LINES.machineSlots }, (_, index) => ({ line: position, slot: index + 1 })),
        )
        .filter((place) => !factory.machines.some((machine) => isSamePlace(machine, place)));

const PackerOffer = ({ place, factory, actions, onClose }: ContentProps) => {
    const t = useTranslations('machine');
    const cost = nextPackerCost(factory);
    const obstacle = hasMachine(factory, 'packer', place.line)
        ? t('onLine')
        : cost === null
          ? t('allBought')
          : null;
    return (
        <section className="flex flex-col gap-3">
            <h3 className="font-semibold">{t('packer')}</h3>
            <p>{t('packerText', { boxes: PACKER.boxes, percent: PACKER.pricePercent })}</p>
            {obstacle ? (
                <p className="text-money">{obstacle}</p>
            ) : (
                <div className="self-end">
                    <BuyButton
                        cost={cost}
                        isPending={actions.isPending}
                        onBuy={() => actions.place('packer', place, onClose)}
                        label={t('packer')}
                    />
                </div>
            )}
        </section>
    );
};

const NotifierOffer = ({ place, factory, actions, isConnected, onConnect, onClose }: ContentProps) => {
    const t = useTranslations('machine');
    const format = useFormatter();
    const time = format.dateTime(Date.UTC(2000, 0, 1, NOTIFIER.digestHour), { timeStyle: 'short', timeZone: 'UTC' });
    return (
        <section className="flex flex-col gap-3">
            <h3 className="font-semibold">{t('notifier')}</h3>
            <p>{t('notifierText')}</p>
            <p className="text-sm">{t('notifierLimits', { max: NOTIFIER.instantPerDay, time })}</p>
            {hasMachine(factory, 'notifier', place.line) ? (
                <p className="text-money">{t('notifierOnLine')}</p>
            ) : (
                <Button
                    className="self-end"
                    disabled={actions.isPending}
                    onClick={() => actions.place('notifier', place, isConnected ? onClose : onConnect)}
                >
                    {isConnected ? t('putFree') : t('putAndConnect')}
                </Button>
            )}
        </section>
    );
};

const Offers = (props: ContentProps) => {
    const t = useTranslations('machine');
    const hasTelegram = useSignInProviders().includes('telegram');
    const { filterLevel } = findLine(props.factory, props.place.line);
    const needed = Math.min(machineFilterLevel('packer'), machineFilterLevel('notifier'));
    if (filterLevel < needed) return <p className="text-money">{t('needsFilter', { level: needed })}</p>;
    return (
        <>
            <PackerOffer {...props} />
            {/* Without Telegram on this site it would have nowhere to write. */}
            {hasTelegram && <NotifierOffer {...props} />}
        </>
    );
};

type MoveProps = ContentProps & { kind: MachineKind };

const MoveMachine = ({ kind, place, factory, actions, isConnected, onConnect, onClose }: MoveProps) => {
    const t = useTranslations('machine');
    const tType = useTranslations('eventType');
    const waiting =
        kind === 'packer'
            ? (Object.entries(findLine(factory, place.line).packBuffer) as [Parameters<typeof tType>[0], number][])
            : [];
    const places = freePlaces(factory, kind, place);
    return (
        <>
            {waiting.map(([type, count]) => (
                <p key={type}>
                    {tType(type)}. {t('waiting', { count, boxes: PACKER.boxes })}
                </p>
            ))}
            {kind === 'notifier' && !isConnected && (
                <>
                    <p className="text-money">{t('notConnected')}</p>
                    <Button className="self-start" onClick={onConnect}>
                        {t('connect')}
                    </Button>
                </>
            )}
            <p>{kind === 'packer' ? t('moveText') : t('moveNotifierText')}</p>
            <div className="flex flex-wrap gap-2">
                {places.map((to) => (
                    <Button key={`${to.line} ${to.slot}`} disabled={actions.isPending} onClick={() => actions.move(place, to, onClose)}>
                        {t('place', { position: to.line, slot: to.slot })}
                    </Button>
                ))}
            </div>
        </>
    );
};

/** Opens for one place on a line: offers machines for it, or moves the one that stands there. */
export const MachineDialog = (props: Props) => {
    const t = useTranslations('machine');
    const titleId = useId();
    const snapshot = useFactory();
    const me = useMe(snapshot?.isSaved ?? false);
    // Here and not in the parts below: they change places as soon as the machine stands, before the action ends.
    const actions = usePlaceMachine();
    if (!snapshot) return null;
    const { factory } = snapshot;
    const machine = factory.machines.find((one) => isSamePlace(one, props.place));
    const content = { ...props, factory, actions, isConnected: canNotify(me) };
    return (
        <Dialog modal titleId={titleId} onClose={props.onClose} className="m-auto w-112 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {!machine ? t('title') : machine.kind === 'packer' ? t('moveTitle') : t('notifier')}
            </h2>
            {machine ? <MoveMachine {...content} kind={machine.kind} /> : <Offers {...content} />}
            <ErrorText code={actions.errorCode} />
            <Button className="mt-2 self-start" onClick={props.onClose}>
                {t('close')}
            </Button>
        </Dialog>
    );
};
