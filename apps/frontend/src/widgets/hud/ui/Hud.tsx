'use client';

import { countSlots, freeSlots, hasOrders, isOrderReady, isTruckHere, pickBest, warehouseSlots } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFactory } from '@/entities/factory';
import { useMe, useSignInProviders } from '@/entities/user';
import { useOrderText } from '@/features/deliver-order';
import { useFillMe } from '@/features/manage-account';
import { SaleProblem, SellBestButton } from '@/features/sell-boxes';
import { SignInProblem, type SignInReason } from '@/features/sign-in';
import { Button } from '@/shared/ui/Button';
import { Plate } from '@/shared/ui/Plate';
import { Balance } from './Balance';
import { SettingsDialog } from './SettingsDialog';

interface Props {
    /** The belt can not be reached right now. */
    isLost: boolean;
    isWarehouseOpen: boolean;
    onToggleWarehouse: () => void;
    onOpenBox: (eventId: number) => void;
    onOpenSignIn: (reason: SignInReason) => void;
    onOpenOrders: () => void;
}

/** News about a rare box or a new order stay this long. */
const NEWS_MS = 60_000;
const NOTICE = 'flex items-center gap-3 bg-notice px-4 py-2 font-semibold';

export const Hud = ({ isLost, isWarehouseOpen, onToggleWarehouse, onOpenBox, onOpenSignIn, onOpenOrders }: Props) => {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const tMeta = useTranslations('meta');
    const t = useTranslations('hud');
    const tType = useTranslations('eventType');
    const snapshot = useFactory();
    const factory = snapshot?.factory;
    const me = useMe(snapshot?.isSaved ?? false);
    useFillMe(me);
    const isUnsaved = snapshot && (!snapshot.isSaved || me?.isGuest);
    const canSignIn = useSignInProviders().length > 0;
    const isBotBlocked =
        factory?.machines.some(({ kind }) => kind === 'notifier') &&
        me?.identities.some(({ provider, canMessage }) => provider === 'telegram' && !canMessage);

    const rare = factory?.safe.findLast(({ caughtAt }) => factory.settledAt - caughtAt < NEWS_MS);
    const rareTitle = rare && (snapshot?.safeDetails.find(({ eventId }) => eventId === rare.eventId)?.title ?? tType(rare.type));
    // Everything may wait for the orders, then there is nothing to send.
    const canSell =
        factory && isTruckHere(factory, factory.settledAt) && pickBest(factory, snapshot.multipliers, 'truck').length > 0;
    const orderText = useOrderText();
    const orders = factory?.orders.open ?? [];
    const readyOrder = factory && orders.find((order) => isOrderReady(factory, order));
    const newOrder = factory && orders.findLast(({ createdAt }) => factory.settledAt - createdAt < NEWS_MS);
    const orderNews = readyOrder ?? newOrder;
    return (
        <>
            {/* Not fully opaque on purpose. Chrome skips the part of the WebGL canvas that is hidden behind
                an opaque bar, and then leaves a black strip of the same height at the bottom. */}
            <header className="fixed inset-x-0 top-0 z-20 h-hud opacity-[0.999]">
                <Plate className="grid h-full grid-cols-[1fr_auto_1fr] items-center gap-4 bg-hud px-4">
                    <p className="text-xl font-semibold whitespace-nowrap text-money tabular-nums">
                        <span className="sr-only">{t('money')} </span>
                        {factory && <Balance cents={factory.moneyCents} />}
                    </p>
                    <h1 className="font-logo text-base max-lg:sr-only">{tMeta('title')}</h1>
                    <div className="col-start-3 flex items-center justify-end gap-2">
                        {factory && hasOrders(factory) && (
                            <Button
                                aria-haspopup="dialog"
                                className={`whitespace-nowrap tabular-nums ${readyOrder ? 'text-money' : ''}`}
                                onClick={onOpenOrders}
                            >
                                {t('orders', { count: orders.length })}
                            </Button>
                        )}
                        {factory && (
                            <Button className="whitespace-nowrap tabular-nums" onClick={onToggleWarehouse}>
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
                {/* In the warehouse the second truck shows it. */}
                {!isWarehouseOpen && orderNews && (
                    <Plate className={NOTICE}>
                        <span className="max-w-120 truncate">
                            {t(readyOrder ? 'orderReady' : 'orderNew', { goods: orderText(orderNews) })}
                        </span>
                        <Button className="shrink-0" aria-haspopup="dialog" onClick={onOpenOrders}>
                            {t('look')}
                        </Button>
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
