'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef } from 'react';
import { LanguageSwitch } from '@/features/change-language';
import { SoundSwitch } from '@/features/change-sound';
import { confirmSound } from '@/shared/lib/sound';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';

/** Language and sound, once, over the running factory. Everything is already chosen, so one click is enough. */
export const FirstVisit = () => {
    const tMeta = useTranslations('meta');
    const tSettings = useTranslations('settings');
    const t = useTranslations('firstVisit');
    const titleId = useId();
    const languageId = useId();
    const soundId = useId();
    const play = useRef<HTMLButtonElement>(null);
    // The dialog itself would give the focus to the first language.
    useEffect(() => play.current?.focus(), []);
    return (
        <Dialog modal framed titleId={titleId} onClose={confirmSound} className="m-auto w-112 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="font-logo text-xl text-money">
                {tMeta('title')}
            </h2>
            <p>{t('text')}</p>
            <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3">
                <p id={languageId}>{tSettings('language')}</p>
                <LanguageSwitch labelId={languageId} />
                <p id={soundId}>{tSettings('sound')}</p>
                <SoundSwitch labelId={soundId} />
            </div>
            <Button ref={play} className="mt-3 py-2.5 text-xl text-money" onClick={confirmSound}>
                {t('play')}
            </Button>
        </Dialog>
    );
};
