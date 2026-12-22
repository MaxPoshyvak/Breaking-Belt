'use client';

import { machineFilterLevel, nextMachineCost, NOTIFIER, placeProblem } from '@my-app/engine';
import type { MachineKind } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { BuyButton } from '@/entities/factory';
import { useSignInProviders } from '@/entities/user';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { useMachineText } from '../hooks/useMachineText';
import { combinerPlaces } from '../model/combiner-places';
import type { MachineProps } from '../model/dialog-props';

const Offer = ({ name, text, children }: { name: string; text: ReactNode; children: ReactNode }) => (
    <li className="flex flex-col gap-2">
        <h3 className="font-semibold">{name}</h3>
        <p>{text}</p>
        <div className="self-end text-right">{children}</div>
    </li>
);

/** Why this machine can not stand here, in words. Null when it can. */
const useObstacle = ({ factory, place }: MachineProps) => {
    const t = useTranslations('machine');
    const tError = useTranslations('error');
    return (kind: MachineKind): string | null => {
        const problem = placeProblem(factory, kind, place);
        if (problem === 'FILTER_LEVEL_TOO_LOW') return t('needsFilter', { level: machineFilterLevel(kind) });
        if (problem) return tError(problem);
        return nextMachineCost(factory, kind) === null ? t('allBought') : null;
    };
};

/** Everything that can be put in an empty place. The combiner asks more before it is bought. */
export const MachineOffers = (props: MachineProps & { onChooseCombiner: () => void }) => {
    const { factory, place, actions, isConnected, onChooseCombiner, onConnect, onClose } = props;
    const t = useTranslations('machine');
    const textOf = useMachineText();
    const format = useFormatter();
    const money = useMoney();
    const obstacleOf = useObstacle(props);
    // Without Telegram on this site the notifier would have nowhere to write.
    const hasTelegram = useSignInProviders().includes('telegram');
    const time = format.dateTime(Date.UTC(2000, 0, 1, NOTIFIER.digestHour), { timeStyle: 'short', timeZone: 'UTC' });

    const buy = (kind: 'packer' | 'scanner') => {
        const obstacle = obstacleOf(kind);
        if (obstacle) return <p className="text-money">{obstacle}</p>;
        return (
            <BuyButton
                cost={nextMachineCost(factory, kind)}
                isPending={actions.isPending}
                onBuy={() => actions.place({ kind, ...place }, onClose)}
                label={t(kind)}
            />
        );
    };
    const combinerCost = nextMachineCost(factory, 'combiner');
    const combinerObstacle =
        combinerCost === null
            ? t('allBought')
            : factory.lines.length < 2
              ? t('needsTwoLines')
              : combinerPlaces(factory, place).some(({ isFree }) => isFree)
                ? null
                : t('neighbourTaken');
    const notifierObstacle = obstacleOf('notifier');

    return (
        <ul className="flex flex-col gap-5">
            <Offer name={t('combiner')} text={textOf('combiner')}>
                {combinerObstacle ? (
                    <p className="text-money">{combinerObstacle}</p>
                ) : (
                    <Button onClick={onChooseCombiner}>{t('chooseRecipe', { cost: money(combinerCost ?? 0) })}</Button>
                )}
            </Offer>
            <Offer name={t('packer')} text={textOf('packer')}>
                {buy('packer')}
            </Offer>
            <Offer name={t('scanner')} text={textOf('scanner')}>
                {buy('scanner')}
            </Offer>
            {hasTelegram && (
                <Offer
                    name={t('notifier')}
                    text={
                        <>
                            {textOf('notifier')}
                            <span className="mt-2 block text-sm">{t('notifierLimits', { max: NOTIFIER.instantPerDay, time })}</span>
                        </>
                    }
                >
                    {notifierObstacle ? (
                        <p className="text-money">{notifierObstacle}</p>
                    ) : (
                        <Button
                            disabled={actions.isPending}
                            onClick={() => actions.place({ kind: 'notifier', ...place }, isConnected ? onClose : onConnect)}
                        >
                            {isConnected ? t('putFree') : t('putAndConnect')}
                        </Button>
                    )}
                </Offer>
            )}
        </ul>
    );
};
