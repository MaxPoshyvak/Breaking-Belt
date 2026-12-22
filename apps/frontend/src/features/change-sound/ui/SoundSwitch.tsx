'use client';

import { useTranslations } from 'next-intl';
import { changeSound, useSoundSetting } from '@/shared/lib/sound';
import { Button } from '@/shared/ui/Button';

export const SoundSwitch = ({ labelId }: { labelId: string }) => {
    const t = useTranslations('sound');
    const { isOn } = useSoundSetting();
    return (
        <div role="group" aria-labelledby={labelId} className="flex gap-2">
            {[false, true].map((value) => (
                <Button key={String(value)} aria-pressed={value === isOn} onClick={() => changeSound(value)}>
                    {t(value ? 'on' : 'off')}
                </Button>
            ))}
        </div>
    );
};
