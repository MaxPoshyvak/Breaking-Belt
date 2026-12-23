'use client';

import { changeSound, useSoundSetting } from '@/shared/lib/sound';
import { OnOffSwitch } from './OnOffSwitch';

export const SoundSwitch = ({ labelId }: { labelId: string }) => (
    <OnOffSwitch labelId={labelId} isOn={useSoundSetting().isOn} onChange={changeSound} />
);
