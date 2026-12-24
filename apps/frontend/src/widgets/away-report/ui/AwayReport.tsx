'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { GoodsIcon } from '@/entities/belt-event';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { useAwayReport } from './useAwayReport';

/** What the arms have caught while nobody was looking. It can wait for another dialog. */
export const AwayReport = ({ isWaiting }: { isWaiting: boolean }) => {
    const t = useTranslations('away');
    const tType = useTranslations('eventType');
    const money = useMoney();
    const titleId = useId();
    const { report, close } = useAwayReport();
    if (!report || isWaiting) return null;
    const { caught, valueCents, rare } = report;
    return (
        <Dialog modal titleId={titleId} title={t('title')} onClose={close} className="m-auto w-112 max-w-[calc(100vw-2rem)]">
            <p>{t('caught', { count: caught })}</p>
            {valueCents > 0 && (
                <p>
                    {t.rich('value', {
                        amount: money(valueCents),
                        money: (chunks) => <span className="font-semibold text-money">{chunks}</span>,
                    })}
                </p>
            )}
            {rare.length > 0 && (
                <section className="bg-steel-shade p-3">
                    <h3>{t('rare', { count: rare.length })}</h3>
                    <ul className="mt-2 flex flex-col gap-2">
                        {rare.map(({ eventId, type, title }) => (
                            <li key={eventId} className="flex items-center gap-3 font-semibold text-money">
                                <GoodsIcon type={type} />
                                <span className="min-w-0 wrap-anywhere">{title || tType(type)}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            <Button className="mt-2 self-end" onClick={close}>
                {t('close')}
            </Button>
        </Dialog>
    );
};
