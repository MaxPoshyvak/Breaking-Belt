'use client';

import { nextLineCost } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { BuyButton, useFactory } from '@/entities/factory';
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
        <Dialog modal titleId={titleId} title={t('newLine')} onClose={onClose} className="m-auto w-112 max-w-[calc(100vw-2rem)]">
            <p>{t('newLineText')}</p>
            <ErrorText code={errorCode} />
            <div className="mt-2 self-end">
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
