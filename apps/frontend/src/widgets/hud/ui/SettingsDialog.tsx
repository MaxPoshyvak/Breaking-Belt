'use client';

import type { Me } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { LanguageSwitch } from '@/features/change-language';
import { MusicSwitch, SoundSwitch } from '@/features/change-sound';
import { LeaveButtons, TimezoneSelect, useUpdateMe } from '@/features/manage-account';
import { ConnectedAccounts, PrivacyLink } from '@/features/sign-in';
import { Dialog } from '@/shared/ui/Dialog';

/** A guest sees only the language, the sound and the music. A saved player also manages the account here. */
export const SettingsDialog = ({ me, onClose }: { me: Me | undefined; onClose: () => void }) => {
    const t = useTranslations('settings');
    const titleId = useId();
    const languageId = useId();
    const soundId = useId();
    const musicId = useId();
    const accountsId = useId();
    const { update } = useUpdateMe();
    const account = me && !me.isGuest ? me : null;
    return (
        <Dialog modal titleId={titleId} title={t('title')} onClose={onClose} className="m-auto w-104 max-w-[calc(100vw-2rem)]">
            <p id={languageId}>{t('language')}</p>
            <LanguageSwitch labelId={languageId} onSwitch={(locale) => account && update({ locale })} />
            <p id={soundId} className="mt-1">
                {t('sound')}
            </p>
            <SoundSwitch labelId={soundId} />
            <p id={musicId} className="mt-1">
                {t('music')}
            </p>
            <MusicSwitch labelId={musicId} />
            {account && (
                <>
                    <h3 id={accountsId} className="mt-3 font-semibold">
                        {t('accounts')}
                    </h3>
                    <ConnectedAccounts me={account} labelId={accountsId} />
                    <div className="mt-3 flex flex-col gap-2">
                        <TimezoneSelect me={account} />
                    </div>
                    <div className="mt-3 flex flex-col gap-2">
                        <LeaveButtons />
                    </div>
                </>
            )}
            <div className="mt-3">
                <PrivacyLink />
            </div>
        </Dialog>
    );
};
