'use client';

import { nextLineCost } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { BuyButton, useFactory } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useBuyLine } from '../hooks/useBuyLine';

export const NewLineDialog = ({ onClose }: { onClose: () => void }) => {
    const t = useTranslations('upgrade');
    const titleId = useId();
    const factory = useFactory()?.factory;
    const { buyLine, isPending, errorCode } = useBuyLine();
    if (!factory) return null;
    return (
        <Dialog modal titleId={titleId} onClose={onClose} className="m-auto w-112 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {t('newLine')}
            </h2>
            <p>{t('newLineText')}</p>
            <ErrorText code={errorCode} />
            <div className="mt-2 flex items-start justify-between gap-4">
                <Button onClick={onClose}>{t('close')}</Button>
                <BuyButton
                    cost={nextLineCost(factory)}
                    isPending={isPending}
                    onBuy={() => buyLine(onClose)}
                    label={t('newLine')}
                />
            </div>
        </Dialog>
    );
};
