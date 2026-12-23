'use client';

import { machineFilterLevel, nextMachineCost, PACKER, placeProblem, scanCooldownMs, SCANNER } from '@my-app/engine';
import { PRODUCT_TYPES, type MachineKind } from '@my-app/types';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { BuyButton } from '@/entities/factory';
import { useSignInProviders } from '@/entities/user';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { combinerPlaces } from '../model/combiner-places';
import type { MachineProps } from '../model/dialog-props';
import { MachinePicture } from './MachinePicture';

interface OfferProps {
    kind: MachineKind;
    /** The main thing it does, in a word or a number. */
    effect: string;
    text: string;
    children: ReactNode;
}

const Offer = ({ kind, effect, text, children }: OfferProps) => {
    const t = useTranslations('machine');
    return (
        <li className="flex flex-col gap-1.5 bg-steel-shade p-3">
            <div className="relative">
                <MachinePicture kind={kind} />
                <p className="plate absolute right-0 bottom-0 px-2.5 py-1.5 text-lg leading-none font-semibold text-money">{effect}</p>
            </div>
            <h3 className="mt-0.5 text-lg leading-tight font-semibold">{t(kind)}</h3>
            <p className="text-sm">{text}</p>
            <div className="mt-auto flex min-h-10 items-center justify-end pt-1">{children}</div>
        </li>
    );
};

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
    const money = useMoney();
    const obstacleOf = useObstacle(props);
    // Without Telegram on this site the notifier would have nowhere to write.
    const hasTelegram = useSignInProviders().includes('telegram');

    const buy = (kind: 'packer' | 'scanner') => {
        const obstacle = obstacleOf(kind);
        if (obstacle) return <p className="text-sm text-money">{obstacle}</p>;
        return (
            <BuyButton
                cost={nextMachineCost(factory, kind)}
                isPending={actions.isPending}
                onBuy={() => actions.place({ kind, ...place }, onClose)}
                label={t(kind)}
                isRow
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
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Offer kind="combiner" effect={t('effect.combiner', { count: PRODUCT_TYPES.length })} text={t('short.combiner')}>
                {combinerObstacle ? (
                    <p className="text-sm text-money">{combinerObstacle}</p>
                ) : (
                    <Button onClick={onChooseCombiner}>{t('chooseRecipe', { cost: money(combinerCost ?? 0) })}</Button>
                )}
            </Offer>
            <Offer
                kind="packer"
                effect={t('effect.price', { times: PACKER.pricePercent / 100 })}
                text={t('short.packer', { boxes: PACKER.boxes })}
            >
                {buy('packer')}
            </Offer>
            <Offer
                kind="scanner"
                effect={t('effect.price', { times: SCANNER.pricePercent / 100 })}
                text={t('short.scanner', { seconds: scanCooldownMs / 1000 })}
            >
                {buy('scanner')}
            </Offer>
            {hasTelegram && (
                <Offer kind="notifier" effect={t('effect.notifier')} text={t('short.notifier')}>
                    {notifierObstacle ? (
                        <p className="text-sm text-money">{notifierObstacle}</p>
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
