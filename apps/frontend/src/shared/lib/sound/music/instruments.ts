import { glide, hiss, metal, mix, strike, tone, type Wave } from '../synth';
import { pitchOf } from './score';

export interface Instrument {
    make: (pitch: number) => Wave;
    /** From -1 on the left to 1 on the right. */
    pan: number;
    /** A held note: seconds in which it comes and goes. Without it the note rings until it dies by itself. */
    held?: { attack: number; release: number };
}

const struck = (seconds: number, pitch: number, partials: readonly (readonly [ratio: number, share: number, decay: number])[], attack: number) =>
    mix(
        ...partials.map(([ratio, share, decay]) =>
            tone(seconds, {
                pitch: pitch * ratio,
                // The last tenth of a second goes to silence, so a cut tail has no click.
                loudness: (time) => strike(decay, attack)(time) * share * Math.min(1, (seconds - time) * 10),
            }),
        ),
    );

export const INSTRUMENTS = {
    /** A music box: a clear note with a small tick of the comb. */
    musicBox: { make: (pitch) => struck(2.2, pitch, [[1, 0.8, 0.5], [2, 0.2, 0.28], [4.1, 0.08, 0.06]], 0.003), pan: 0.1 },
    /** Small high bells for the loud moments. */
    chime: { make: (pitch) => struck(2, pitch, [[1, 0.7, 0.45], [2.76, 0.16, 0.12], [5.4, 0.05, 0.04]], 0.002), pan: -0.35 },
    /** Wooden bars: short and dry, so a quick tune jumps. */
    xylophone: { make: (pitch) => struck(0.7, pitch, [[1, 0.9, 0.11], [3, 0.25, 0.04], [6.2, 0.08, 0.012]], 0.002), pan: 0.2 },
    /** Somebody whistles at work. */
    whistle: {
        make: (pitch) =>
            mix(
                tone(2.4, { pitch: (time) => pitch * (1 + 0.006 * Math.min(1, time * 4) * Math.sin(time * 35)), loudness: 0.6 }),
                tone(2.4, { pitch: pitch * 2, loudness: 0.05 }),
                hiss(2.4, { pitch, focus: 6, loudness: 0.04, seed: 47 }),
            ),
        pan: -0.1,
        held: { attack: 0.03, release: 0.07 },
    },
    /** Short plucked tongues of iron. */
    kalimba: { make: (pitch) => struck(1.4, pitch, [[1, 0.85, 0.26], [2, 0.12, 0.12], [5.8, 0.06, 0.02]], 0.003), pan: -0.25 },
    bass: { make: (pitch) => struck(1.8, pitch, [[1, 0.8, 0.5], [2, 0.25, 0.3], [3, 0.08, 0.12]], 0.012), pan: 0 },
    /** A soft step. */
    kick: { make: () => tone(0.3, { pitch: glide(120, 52, 0.06), loudness: (time) => strike(0.07, 0.003)(time) * Math.min(1, (0.3 - time) * 10) }), pan: 0 },
    /** A brush on a small drum. */
    brush: { make: () => hiss(0.25, { pitch: 2600, focus: 0.9, loudness: (time) => strike(0.035, 0.004)(time) * 0.6, seed: 45 }), pan: 0.15 },
    /** A strap with little bells. */
    sleigh: {
        make: () =>
            mix(
                hiss(0.3, { pitch: 4600, focus: 4, loudness: (time) => strike(0.05, 0.004)(time) * 0.5, seed: 41 }),
                metal(0.3, 2150, 0.03, 0.2),
            ),
        pan: 0.4,
    },
    /** An old gear clicks. */
    gear: {
        make: () =>
            mix(metal(0.25, 620, 0.018, 0.3), hiss(0.25, { pitch: 2400, focus: 2, loudness: (time) => strike(0.008)(time) * 0.4, seed: 43 })),
        pan: -0.45,
    },
} as const satisfies Record<string, Instrument>;

export type InstrumentName = keyof typeof INSTRUMENTS;

/** One sample serves the keys next to it, played a little slower or faster. */
const SAMPLE_STEP = 4;

export const sampleFor = (key: number) => {
    const sampleKey = Math.round(key / SAMPLE_STEP) * SAMPLE_STEP;
    return { sampleKey, rate: 2 ** ((key - sampleKey) / 12) };
};

export const makeSample = (name: InstrumentName, sampleKey: number): Wave => INSTRUMENTS[name].make(pitchOf(sampleKey));
