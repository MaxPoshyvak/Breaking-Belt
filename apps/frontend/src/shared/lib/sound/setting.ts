import { setMusicOn } from './music-player';
import { setPlayerOn } from './player';
import { speakers } from './speakers';

const MAX_AGE = 60 * 60 * 24 * 365;

export interface SoundSetting {
    isOn: boolean;
    isMusicOn: boolean;
    /** False until the player has made the choice of the first visit. */
    isChosen: boolean;
}

const readSwitch = (cookies: string, name: string) => {
    const value = cookies
        .split('; ')
        .find((cookie) => cookie.startsWith(`${name}=`))
        ?.slice(name.length + 1);
    return value === 'on' ? true : value === 'off' ? false : undefined;
};

export const readSoundCookies = (cookies: string): SoundSetting => {
    const sound = readSwitch(cookies, 'sound');
    const isOn = sound ?? false;
    // Who chose the sound before there was music gets the music with it.
    return { isOn, isMusicOn: readSwitch(cookies, 'music') ?? isOn, isChosen: sound !== undefined };
};

const writeSwitch = (name: string, isOn: boolean) => {
    document.cookie = `${name}=${isOn ? 'on' : 'off'}; path=/; max-age=${MAX_AGE}; samesite=lax`;
};

let setting: SoundSetting | null = null;
const listeners = new Set<() => void>();

const change = (next: SoundSetting) => {
    setting = next;
    if (next.isChosen) {
        writeSwitch('sound', next.isOn);
        writeSwitch('music', next.isMusicOn);
    }
    for (const listener of listeners) listener();
};

/** Only in the browser. */
export const getSoundSetting = (): SoundSetting => (setting ??= readSoundCookies(document.cookie));

export const subscribeToSound = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

const play = ({ isOn, isMusicOn }: SoundSetting) => {
    setPlayerOn(isOn);
    setMusicOn(isMusicOn);
};

/** The first visit has one switch for everything that is heard. After it the music has its own. */
export const withSound = (now: SoundSetting, isOn: boolean): SoundSetting => ({
    ...now,
    isOn,
    isMusicOn: now.isChosen ? now.isMusicOn : isOn,
});

/** Call it from a click, so that the browser lets the sound start. */
export const changeSound = (isOn: boolean) => {
    change(withSound(getSoundSetting(), isOn));
    play(getSoundSetting());
};

/** Call it from a click, like `changeSound`. */
export const changeMusic = (isMusicOn: boolean) => {
    change({ ...getSoundSetting(), isMusicOn });
    play(getSoundSetting());
};

/** The choice of the first visit is made. From now on it is kept in the cookies. */
export const confirmSound = () => change({ ...getSoundSetting(), isChosen: true });

/** A browser starts sound only after a click or a key, so a returning player hears it from the first one. */
export const wakeSound = () => {
    play(getSoundSetting());
    speakers.wake();
};
