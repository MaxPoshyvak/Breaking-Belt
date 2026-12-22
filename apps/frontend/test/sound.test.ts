import { expect, test } from 'bun:test';
import { readSoundCookie } from '../src/shared/lib/sound/setting';
import { AMBIENCES, SOUNDS } from '../src/shared/lib/sound/sounds';

test('the sound is off until the player turns it on', () => {
    expect(readSoundCookie('')).toEqual({ isOn: false, isChosen: false });
    expect(readSoundCookie('NEXT_LOCALE=uk; sound=on')).toEqual({ isOn: true, isChosen: true });
    expect(readSoundCookie('sound=off; NEXT_LOCALE=uk')).toEqual({ isOn: false, isChosen: true });
    expect(readSoundCookie('my-sound=on; sound=loud')).toEqual({ isOn: false, isChosen: false });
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
