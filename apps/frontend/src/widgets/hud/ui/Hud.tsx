'use client';

import { countSlots, freeSlots, isTruckHere, warehouseSlots } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFactory } from '@/entities/factory';
import { useMe, useSignInProviders } from '@/entities/user';
import { useFillMe } from '@/features/manage-account';
import { SaleProblem, SellBestButton } from '@/features/sell-boxes';
import { SignInProblem, type SignInReason } from '@/features/sign-in';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { Plate } from '@/shared/ui/Plate';
import { SettingsDialog } from './SettingsDialog';

interface Props {
    /** The belt can not be reached right now. */
    isLost: boolean;
    isWarehouseOpen: boolean;
    onToggleWarehouse: () => void;
    onOpenBox: (eventId: number) => void;
    onOpenSignIn: (reason: SignInReason) => void;
}

/** News about a rare box stays this long. */
const RARE_NEWS_MS = 60_000;
const NOTICE = 'flex items-center gap-3 bg-notice px-4 py-2 font-semibold';

export const Hud = ({ isLost, isWarehouseOpen, onToggleWarehouse, onOpenBox, onOpenSignIn }: Props) => {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const tMeta = useTranslations('meta');
    const t = useTranslations('hud');
    const tType = useTranslations('eventType');
    const money = useMoney();
    const snapshot = useFactory();
    const factory = snapshot?.factory;
    const me = useMe(snapshot?.isSaved ?? false);
    useFillMe(me);
    const isUnsaved = snapshot && (!snapshot.isSaved || me?.isGuest);
    const canSignIn = useSignInProviders().length > 0;
    const isBotBlocked =
        factory?.machines.some(({ kind }) => kind === 'notifier') &&
        me?.identities.some(({ provider, canMessage }) => provider === 'telegram' && !canMessage);

    const rare = factory?.safe.findLast(({ caughtAt }) => factory.settledAt - caughtAt < RARE_NEWS_MS);
    const rareTitle = rare && (snapshot?.safeDetails.find(({ eventId }) => eventId === rare.eventId)?.title ?? tType(rare.type));
    const canSell = factory && factory.stacks.length > 0 && isTruckHere(factory, factory.settledAt);
    return (
        <>
            {/* Not fully opaque on purpose. Chrome skips the part of the WebGL canvas that is hidden behind
                an opaque bar, and then leaves a black strip of the same height at the bottom. */}
            <header className="fixed inset-x-0 top-0 z-20 h-hud opacity-[0.999]">
                <Plate className="grid h-full grid-cols-[1fr_auto_1fr] items-center gap-4 bg-hud px-4">
                    <p className="text-xl font-semibold text-money tabular-nums">
                        <span className="sr-only">{t('money')} </span>
                        {factory && (
                            <span key={factory.moneyCents} className="inline-block origin-left animate-pay">
                                {money(factory.moneyCents)}
                            </span>
                        )}
                    </p>
                    <h1 className="font-logo text-base max-md:sr-only">{tMeta('title')}</h1>
                    <div className="flex items-center justify-end gap-2">
                        {factory && (
                            <Button className="tabular-nums" onClick={onToggleWarehouse}>
                                {isWarehouseOpen
                                    ? `‹ ${t('factory')}`
                                    : `${t('warehouse', { used: countSlots(factory.stacks), total: warehouseSlots(factory) })} ›`}
                            </Button>
                        )}
                        {isUnsaved && canSignIn && (
                            <Button aria-haspopup="dialog" className="text-money" onClick={() => onOpenSignIn('save')}>
                                {t('save')}
                            </Button>
                        )}
                        <Button aria-haspopup="dialog" onClick={() => setIsSettingsOpen(true)}>
                            {t('settings')}
                        </Button>
                    </div>
                </Plate>
            </header>
            <div
                role="status"
                className="fixed top-[calc(var(--spacing-hud)+0.75rem)] right-4 z-10 flex flex-col items-end gap-2"
            >
                {isLost && <Plate className={NOTICE}>{t('reconnecting')}</Plate>}
                <SignInProblem className={`${NOTICE} max-w-120`} />
                <SaleProblem className={`${NOTICE} max-w-120`} />
                {isBotBlocked && (
                    <Plate className={`${NOTICE} max-w-120`}>
                        {t('botBlocked')}
                        {/* Another sign-in with Telegram allows the bot to write again. */}
                        <Button className="shrink-0" aria-haspopup="dialog" onClick={() => onOpenSignIn('notifier')}>
                            {t('turnOn')}
                        </Button>
                    </Plate>
                )}
                {/* In the warehouse the safe itself shows it. */}
                {!isWarehouseOpen && rare && (
                    <Plate className={NOTICE}>
                        <span className="max-w-80 truncate">{t('rareCaught', { title: rareTitle ?? '' })}</span>
                        <Button onClick={() => onOpenBox(rare.eventId)}>{t('look')}</Button>
                    </Plate>
                )}
                {!isWarehouseOpen && factory && freeSlots(factory) <= 0 && <Plate className={NOTICE}>{t('full')}</Plate>}
                {!isWarehouseOpen && canSell && (
                    <Plate className={NOTICE}>
                        <span aria-hidden className="h-4 w-2.5 bg-money" />
                        {t('truckWaiting')}
                        <SellBestButton />
                    </Plate>
                )}
            </div>
            {isSettingsOpen && <SettingsDialog me={me} onClose={() => setIsSettingsOpen(false)} />}
        </>
    );
};
