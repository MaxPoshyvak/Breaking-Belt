'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { Plate } from '@/shared/ui/Plate';
import { SettingsDialog } from './SettingsDialog';

interface Props {
    /** The belt can not be reached right now. */
    isLost: boolean;
}

export const Hud = ({ isLost }: Props) => {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const tMeta = useTranslations('meta');
    const t = useTranslations('hud');
    return (
        <>
            {/* Not fully opaque on purpose. Chrome skips the part of the WebGL canvas that is hidden behind
                an opaque bar, and then leaves a black strip of the same height at the bottom. */}
            <header className="fixed inset-x-0 top-0 h-hud opacity-[0.999]">
                <Plate className="flex h-full items-center justify-between bg-hud px-4">
                    <h1 className="font-logo text-base text-money">{tMeta('title')}</h1>
                    <Button aria-haspopup="dialog" onClick={() => setIsSettingsOpen(true)}>
                        {t('settings')}
                    </Button>
                </Plate>
            </header>
            <div role="status" className="fixed top-[calc(var(--spacing-hud)+0.75rem)] right-4">
                {isLost && <Plate className="bg-notice px-4 py-2 font-semibold">{t('reconnecting')}</Plate>}
            </div>
            {isSettingsOpen && <SettingsDialog onClose={() => setIsSettingsOpen(false)} />}
        </>
    );
};
