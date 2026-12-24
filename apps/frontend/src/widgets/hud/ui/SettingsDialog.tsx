'use client';

import type { Me } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { LanguageSwitch } from '@/features/change-language';
import { MusicSwitch, SoundSwitch } from '@/features/change-sound';
import { LeaveButtons, TimezoneSelect, useUpdateMe } from '@/features/manage-account';
import { ConnectedAccounts, PrivacyLink } from '@/features/sign-in';
import { Card } from '@/shared/ui/Card';
import { Dialog } from '@/shared/ui/Dialog';
import { PixelIcon } from '@/shared/ui/PixelIcon';
import type { PixelIconName } from '@/shared/ui/pixel-icons';

/** One setting: a picture, its name and the buttons. */
const Setting = ({ icon, name, id, children }: { icon: PixelIconName; name: string; id: string; children: ReactNode }) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <PixelIcon name={icon} />
        <p id={id} className="grow font-semibold">
            {name}
        </p>
        {children}
    </div>
);

/** A guest sees only the language, the sound and the music. A saved player also manages the account here. */
export const SettingsDialog = ({ me, onClose }: { me: Me | undefined; onClose: () => void }) => {
    const t = useTranslations('settings');
    const id = useId();
    const { update } = useUpdateMe();
    const account = me && !me.isGuest ? me : null;
    return (
        <Dialog modal titleId={id} title={t('title')} onClose={onClose} className="m-auto w-120 max-w-[calc(100vw-2rem)]">
            <Card>
                <Setting icon="language" name={t('language')} id={`${id}-language`}>
                    <LanguageSwitch labelId={`${id}-language`} onSwitch={(locale) => account && update({ locale })} />
                </Setting>
                <Setting icon="sound" name={t('sound')} id={`${id}-sound`}>
                    <SoundSwitch labelId={`${id}-sound`} />
                </Setting>
                <Setting icon="music" name={t('music')} id={`${id}-music`}>
                    <MusicSwitch labelId={`${id}-music`} />
                </Setting>
            </Card>
            {account && (
                <>
                    <Card title={t('accounts')} titleId={`${id}-accounts`}>
                        <ConnectedAccounts me={account} labelId={`${id}-accounts`} />
                    </Card>
                    <Card>
                        <TimezoneSelect me={account} />
                    </Card>
                    <LeaveButtons />
                </>
            )}
            <PrivacyLink />
        </Dialog>
    );
};
