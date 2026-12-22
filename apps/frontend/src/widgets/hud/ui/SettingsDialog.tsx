'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { LanguageSwitch } from '@/features/change-language';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';

export const SettingsDialog = ({ onClose }: { onClose: () => void }) => {
    const t = useTranslations('settings');
    const titleId = useId();
    const languageId = useId();
    return (
        <Dialog modal titleId={titleId} onClose={onClose} className="m-auto w-96 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {t('title')}
            </h2>
            <p id={languageId}>{t('language')}</p>
            <LanguageSwitch labelId={languageId} />
            <Button className="mt-3 self-end" onClick={onClose}>
                {t('close')}
            </Button>
        </Dialog>
    );
};
