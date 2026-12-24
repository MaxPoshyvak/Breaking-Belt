'use client';

import { freeSlots } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { GoodsIcon } from '@/entities/belt-event';
import { useFactory } from '@/entities/factory';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { DialogFooter } from '@/shared/ui/DialogFooter';
import { Note } from '@/shared/ui/Note';
import { useAwayReport } from './useAwayReport';

/** What the arms have caught while nobody was looking. It can wait for another dialog. */
export const AwayReport = ({ isWaiting }: { isWaiting: boolean }) => {
    const t = useTranslations('away');
    const tType = useTranslations('eventType');
    const money = useMoney();
    const titleId = useId();
    const { report, close } = useAwayReport();
    const factory = useFactory()?.factory;
    if (!report || isWaiting) return null;
    const { caught, valueCents, rare } = report;
    const isFull = factory && freeSlots(factory) <= 0;
    return (
        <Dialog modal titleId={titleId} title={t('title')} onClose={close} className="m-auto w-128 max-w-[calc(100vw-2rem)]">
            <Card>
                <p>
                    {t.rich('caught', {
                        count: caught,
                        big: (chunks) => <span className="block text-3xl font-semibold tabular-nums">{chunks}</span>,
                    })}
                </p>
                {valueCents > 0 && (
                    <p>
                        {t.rich('value', {
                            amount: money(valueCents),
                            money: (chunks) => <span className="font-semibold text-money">{chunks}</span>,
                        })}
                    </p>
                )}
                {isFull && <Note kind="warning">{t('full')}</Note>}
            </Card>
            {rare.length > 0 && (
                <Card title={t('rare', { count: rare.length })}>
                    <ul className="flex flex-col gap-2">
                        {rare.map(({ eventId, type, title }) => (
                            <li key={eventId} className="flex items-center gap-3 bg-steel p-2.5">
                                <GoodsIcon type={type} />
                                <span className="min-w-0">
                                    <span className="block font-semibold wrap-anywhere text-money">{title || tType(type)}</span>
                                    {title && <span className="block text-sm">{tType(type)}</span>}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}
            <DialogFooter>
                <Button className="self-end py-2.5 text-money low:py-1.5 max-sm:self-stretch" onClick={close}>
                    {t('close')}
                </Button>
            </DialogFooter>
        </Dialog>
    );
};
