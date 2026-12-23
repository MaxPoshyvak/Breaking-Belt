'use client';

import { changeMusic, useSoundSetting } from '@/shared/lib/sound';
import { OnOffSwitch } from './OnOffSwitch';

export const MusicSwitch = ({ labelId }: { labelId: string }) => (
    <OnOffSwitch labelId={labelId} isOn={useSoundSetting().isMusicOn} onChange={changeMusic} />
);
