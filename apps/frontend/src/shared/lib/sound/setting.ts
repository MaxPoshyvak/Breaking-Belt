import { setPlayerOn, wakePlayer } from './player';

const COOKIE = { name: 'sound', maxAge: 60 * 60 * 24 * 365 };

export interface SoundSetting {
    isOn: boolean;
    /** False until the player has made the choice of the first visit. */
    isChosen: boolean;
}

export const readSoundCookie = (cookies: string): SoundSetting => {
    const value = cookies
        .split('; ')
        .find((cookie) => cookie.startsWith(`${COOKIE.name}=`))
        ?.slice(COOKIE.name.length + 1);
    return { isOn: value === 'on', isChosen: value === 'on' || value === 'off' };
};

let setting: SoundSetting | null = null;
const listeners = new Set<() => void>();

const change = (next: SoundSetting) => {
    setting = next;
    if (next.isChosen) {
        document.cookie = `${COOKIE.name}=${next.isOn ? 'on' : 'off'}; path=/; max-age=${COOKIE.maxAge}; samesite=lax`;
    }
    for (const listener of listeners) listener();
};

/** Only in the browser. */
export const getSoundSetting = (): SoundSetting => (setting ??= readSoundCookie(document.cookie));

export const subscribeToSound = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

/** Call it from a click, so that the browser lets the sound start. */
export const changeSound = (isOn: boolean) => {
    change({ ...getSoundSetting(), isOn });
    setPlayerOn(isOn);
};

/** The choice of the first visit is made. From now on it is kept in the cookie. */
export const confirmSound = () => change({ ...getSoundSetting(), isChosen: true });

/** A browser starts sound only after a click or a key, so a returning player hears it from the first one. */
export const wakeSound = () => {
    setPlayerOn(getSoundSetting().isOn);
    wakePlayer();
};
