'use client';

import { nextLineCost } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { BuyButton, useFactory } from '@/entities/factory';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useBuyLine } from '../hooks/useBuyLine';
import { UpgradePicture } from './UpgradePicture';

export const NewLineDialog = ({ onClose }: { onClose: () => void }) => {
    const t = useTranslations('upgrade');
    const titleId = useId();
    const factory = useFactory()?.factory;
    const { buyLine, isPending, errorCode } = useBuyLine();
    if (!factory) return null;
    return (
        <Dialog modal titleId={titleId} title={t('newLine')} onClose={onClose} className="m-auto w-120 max-w-[calc(100vw-2rem)]">
            <div className="flex items-start gap-3 bg-steel-shade p-3">
                <UpgradePicture kind="line" />
                <p>{t('newLineText')}</p>
            </div>
            <ErrorText code={errorCode} />
            <div className="self-end">
                <BuyButton
                    cost={nextLineCost(factory)}
                    isPending={isPending}
                    onBuy={() => buyLine(onClose)}
                    label={t('newLine')}
                    isRow
                />
            </div>
        </Dialog>
    );
};
