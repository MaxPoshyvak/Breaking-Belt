import { expect, test } from 'bun:test';
import { readSoundCookies, withSound } from '../src/shared/lib/sound/setting';
import { AMBIENCES, SOUNDS } from '../src/shared/lib/sound/sounds';

test('sound and music are off until the player turns them on', () => {
    expect(readSoundCookies('')).toEqual({ isOn: false, isMusicOn: false, isChosen: false });
    expect(readSoundCookies('NEXT_LOCALE=uk; sound=on; music=off')).toEqual({ isOn: true, isMusicOn: false, isChosen: true });
    expect(readSoundCookies('music=on; sound=off; NEXT_LOCALE=uk')).toEqual({ isOn: false, isMusicOn: true, isChosen: true });
    expect(readSoundCookies('my-sound=on; sound=loud')).toEqual({ isOn: false, isMusicOn: false, isChosen: false });
});

test('a player who chose the sound before there was music gets the music with it', () => {
    expect(readSoundCookies('sound=on').isMusicOn).toBe(true);
    expect(readSoundCookies('sound=off').isMusicOn).toBe(false);
});

test('the switch of the first visit is for sound and music, later only for the sound', () => {
    expect(withSound({ isOn: false, isMusicOn: false, isChosen: false }, true)).toMatchObject({ isOn: true, isMusicOn: true });
    expect(withSound({ isOn: true, isMusicOn: true, isChosen: true }, false)).toMatchObject({ isOn: false, isMusicOn: true });
});

test('every sound can be heard, is not too loud, and starts and ends without a click', () => {
    for (const [name, { make, volume }] of Object.entries(SOUNDS)) {
        const wave = make();
        const peak = wave.reduce((most, value) => Math.max(most, Math.abs(value)), 0) * volume;
        expect(peak, name).toBeGreaterThan(0.01);
        expect(peak, name).toBeLessThan(0.6);
        expect(Math.abs(wave[0]!) * volume, name).toBeLessThan(0.01);
        expect(Math.abs(wave.at(-1)!) * volume, name).toBeLessThan(0.01);
    }
});

test('the background of a screen repeats without a seam', () => {
    for (const [name, { make }] of Object.entries(AMBIENCES)) {
        const wave = make();
        let step = 0;
        for (let i = 1; i < wave.length; i++) step = Math.max(step, Math.abs(wave[i]! - wave[i - 1]!));
        expect(Math.abs(wave[0]! - wave.at(-1)!), name).toBeLessThanOrEqual(step);
    }
});
