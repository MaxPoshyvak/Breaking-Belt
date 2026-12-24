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
import { GearIcon } from '@/shared/ui/GearIcon';
import { Plate } from '@/shared/ui/Plate';
import { Balance } from './Balance';
import { PhoneTabs } from './PhoneTabs';
import { SettingsDialog } from './SettingsDialog';

interface Props {
    /** The belt can not be reached right now. */
    isLost: boolean;
    isWarehouseOpen: boolean;
    /** The player is putting a machine somewhere, and the hint about it stands in the place of the notices. */
    isMoving: boolean;
    onToggleWarehouse: () => void;
    onOpenBox: (eventId: number) => void;
    onOpenSignIn: (reason: SignInReason) => void;
    onOpenOrders: () => void;
}

/** News about a rare box or a new order stay this long. */
const NEWS_MS = 60_000;
const PLATE = 'pointer-events-auto flex min-w-0 items-center gap-3 bg-notice px-3 py-1 font-semibold';
/** One low plate in a row. A long text is cut, so that all of them stay above the first line. */
const NOTICE = `${PLATE} text-sm max-sm:*:last:ml-auto`;
/** Something went wrong, and the player has to read it whole. */
const PROBLEM = `${PLATE} max-w-120 px-4 py-2 phone:px-3 phone:py-1.5 phone:text-sm max-sm:*:last:ml-auto`;
/** Buttons of a notice are as low as the notice. */
const SMALL = 'shrink-0 whitespace-nowrap px-3 py-1';

export const Hud = ({ isLost, isWarehouseOpen, isMoving, onToggleWarehouse, onOpenBox, onOpenSignIn, onOpenOrders }: Props) => {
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
    const isFull = factory && freeSlots(factory) <= 0;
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
                <Plate className="grid h-full grid-cols-[1fr_auto_1fr] items-center gap-4 bg-hud px-4 phone:px-2">
                    <p className="text-xl font-semibold whitespace-nowrap text-money tabular-nums">
                        <span className="sr-only">{t('money')} </span>
                        {factory && <Balance cents={factory.moneyCents} />}
                    </p>
                    <h1 className="font-logo text-base whitespace-nowrap max-xl:sr-only">{tMeta('title')}</h1>
                    <div className="col-start-3 flex items-center justify-end gap-2">
                        {factory && hasOrders(factory) && (
                            <Button
                                aria-haspopup="dialog"
                                className={`whitespace-nowrap tabular-nums phone:px-3 phone:text-sm max-sm:hidden ${readyOrder ? 'text-money' : ''}`}
                                onClick={onOpenOrders}
                            >
                                {t('orders', { count: orders.length })}
                            </Button>
                        )}
                        {factory && (
                            <Button className="whitespace-nowrap tabular-nums phone:px-3 phone:text-sm max-sm:hidden" onClick={onToggleWarehouse}>
                                {isWarehouseOpen
                                    ? `‹ ${t('factory')}`
                                    : `${t('warehouse', { used: countSlots(factory.stacks), total: warehouseSlots(factory) })} ›`}
                            </Button>
                        )}
                        {isUnsaved && canSignIn && (
                            <Button
                                aria-haspopup="dialog"
                                className="whitespace-nowrap text-money phone:px-3 phone:text-sm"
                                onClick={() => onOpenSignIn('save')}
                            >
                                {t('save')}
                            </Button>
                        )}
                        <Button
                            aria-haspopup="dialog"
                            aria-label={t('settings')}
                            className="phone:px-2.5"
                            onClick={() => setIsSettingsOpen(true)}
                        >
                            <GearIcon className="hidden size-5.5 phone:block" />
                            <span className="phone:hidden">{t('settings')}</span>
                        </Button>
                    </div>
                </Plate>
            </header>
            {/* Above the first line, to the right of the chimney. On a phone it is a column at the bottom. */}
            <div
                role="status"
                className="pointer-events-none fixed top-[calc(var(--spacing-hud)+0.5rem)] right-4 left-[calc(var(--u)*128)] z-10 flex flex-col items-end gap-2 phone:top-auto phone:right-2 low:bottom-2 max-sm:bottom-[calc(var(--spacing-tabs)+0.5rem)] max-sm:left-2 max-sm:items-stretch"
            >
                {!isMoving && (
                    <div className="flex max-w-full justify-end gap-2 phone:flex-col low:items-end xl:flex-wrap">
                        {isLost && <Plate className={NOTICE}>{t('reconnecting')}</Plate>}
                        {/* About the machines of the factory, so it does not cover the truck in the warehouse. */}
                        {!isWarehouseOpen && isBotBlocked && (
                            <Plate className={NOTICE}>
                                <span className="truncate phone:whitespace-normal" title={t('botBlocked')}>
                                    {t('botBlocked')}
                                </span>
                                {/* Another sign-in with Telegram allows the bot to write again. */}
                                <Button className={SMALL} aria-haspopup="dialog" onClick={() => onOpenSignIn('notifier')}>
                                    {t('turnOn')}
                                </Button>
                            </Plate>
                        )}
                        {/* In the warehouse the safe itself shows it. */}
                        {!isWarehouseOpen && rare && (
                            <Plate className={NOTICE}>
                                <span className="max-w-80 min-w-0 truncate">{t('rareCaught', { title: rareTitle ?? '' })}</span>
                                <Button className={SMALL} onClick={() => onOpenBox(rare.eventId)}>
                                    {t('look')}
                                </Button>
                            </Plate>
                        )}
                        {/* In the warehouse the second truck shows it. */}
                        {!isWarehouseOpen && orderNews && (
                            // The button is yellow all the time while an order is ready, and here is little room for the same news.
                            <Plate className={`${NOTICE} ${readyOrder ? 'max-xl:hidden low:hidden' : ''}`}>
                                <span className="max-w-80 min-w-0 truncate">
                                    {t(readyOrder ? 'orderReady' : 'orderNew', { goods: orderText(orderNews) })}
                                </span>
                                <Button className={SMALL} aria-haspopup="dialog" onClick={onOpenOrders}>
                                    {t('look')}
                                </Button>
                            </Plate>
                        )}
                        {/* Selling is what helps when the warehouse is full, so both are one notice. */}
                        {!isWarehouseOpen && (isFull || canSell) && (
                            <Plate className={`${NOTICE} ${canSell ? 'shrink-0' : ''}`}>
                                {canSell && <span aria-hidden className="h-4 w-2.5 shrink-0 bg-money" />}
                                <span className={canSell ? 'whitespace-nowrap' : 'truncate phone:whitespace-normal'}>
                                    {t(!isFull ? 'truckWaiting' : canSell ? 'fullShort' : 'full')}
                                </span>
                                {canSell && <SellBestButton className={SMALL} />}
                            </Plate>
                        )}
                    </div>
                )}
                <SignInProblem className={PROBLEM} />
                <SaleProblem className={PROBLEM} />
            </div>
            <PhoneTabs isWarehouseOpen={isWarehouseOpen} onToggleWarehouse={onToggleWarehouse} onOpenOrders={onOpenOrders} />
            {isSettingsOpen && <SettingsDialog me={me} onClose={() => setIsSettingsOpen(false)} />}
        </>
    );
};
