'use client';

import { useSyncExternalStore } from 'react';
import { getSoundSetting, subscribeToSound, type SoundSetting } from './setting';

/** The server does not know the choice. This keeps the first-visit dialog away until the browser has read it. */
const ON_SERVER: SoundSetting = { isOn: false, isMusicOn: false, isChosen: true };

export const useSoundSetting = () => useSyncExternalStore(subscribeToSound, getSoundSetting, () => ON_SERVER);
