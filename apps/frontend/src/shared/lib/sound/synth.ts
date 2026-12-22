import { createRandom } from '@/shared/lib/random';

/** Sounds are made from numbers, so there are no files to load and nobody else's recordings. */
export const SAMPLE_RATE = 32_000;

export type Wave = Float32Array<ArrayBuffer>;
/** Time in seconds since the start of the sound. */
type OverTime = number | ((time: number) => number);
const at = (value: OverTime, time: number) => (typeof value === 'number' ? value : value(time));

export const silence = (seconds: number): Wave => new Float32Array(Math.ceil(seconds * SAMPLE_RATE));

/** A short attack and then a fall. After `decay` seconds one third of the loudness is left. */
export const strike =
    (decay: number, attack = 0.002) =>
    (time: number) =>
        time < attack ? time / attack : Math.exp(-(time - attack) / decay);

/** From one value to another within `seconds`, evenly for the ear. */
export const glide = (from: number, to: number, seconds: number) => (time: number) =>
    from * (to / from) ** Math.min(1, time / seconds);

/** Rises, stays and falls. */
export const swell = (attack: number, hold: number, release: number) => (time: number) => {
    if (time < attack) return Math.sin((time / attack) * (Math.PI / 2));
    if (time < attack + hold) return 1;
    return Math.max(0, 1 - (time - attack - hold) / release) ** 2;
};

const SHAPES = {
    sine: (phase: number) => Math.sin(phase * Math.PI * 2),
    triangle: (phase: number) => 1 - 4 * Math.abs((phase % 1) - 0.5),
    /** Only the first harmonics, so high notes stay clean. */
    reed: (phase: number) =>
        [1, 2, 3, 4, 5, 6].reduce((sum, harmonic) => sum + Math.sin(phase * harmonic * Math.PI * 2) / harmonic, 0) * 0.6,
} as const;

export interface Tone {
    shape?: keyof typeof SHAPES;
    pitch: OverTime;
    loudness: OverTime;
    /** Seconds before it starts. */
    from?: number;
    /** Seconds after which nothing of it is heard. Saves work. */
    lasts?: number;
}

export const tone = (seconds: number, { shape = 'sine', pitch, loudness, from = 0, lasts = seconds }: Tone): Wave => {
    const wave = silence(seconds);
    const start = Math.round(from * SAMPLE_RATE);
    let phase = 0;
    const end = Math.min(wave.length, start + Math.ceil(lasts * SAMPLE_RATE));
    for (let i = start; i < end; i++) {
        const time = (i - start) / SAMPLE_RATE;
        phase += at(pitch, time) / SAMPLE_RATE;
        wave[i] = SHAPES[shape](phase) * at(loudness, time);
    }
    return wave;
};

export interface Hiss {
    /** Middle of the band that is heard. */
    pitch: OverTime;
    /** How narrow the band is: 0.7 is wide, 10 almost sings. */
    focus?: number;
    /** `low` keeps everything under the pitch, `high` everything above it. */
    keep?: 'band' | 'low' | 'high';
    loudness: OverTime;
    from?: number;
    lasts?: number;
    seed?: number;
}

/** Noise through a filter: steam, wind, fire, thuds. */
export const hiss = (seconds: number, { pitch, focus = 0.8, keep = 'band', loudness, from = 0, lasts = seconds, seed = 1 }: Hiss): Wave => {
    const wave = silence(seconds);
    const random = createRandom(seed * 7919 + 1);
    const start = Math.round(from * SAMPLE_RATE);
    let low = 0;
    let band = 0;
    const end = Math.min(wave.length, start + Math.ceil(lasts * SAMPLE_RATE));
    for (let i = start; i < end; i++) {
        const time = (i - start) / SAMPLE_RATE;
        const step = 2 * Math.sin((Math.PI * Math.min(at(pitch, time), SAMPLE_RATE / 6.5)) / SAMPLE_RATE);
        low += step * band;
        const high = random() * 2 - 1 - low - band / focus;
        band += step * high;
        wave[i] = (keep === 'low' ? low : keep === 'high' ? high : band / Math.sqrt(focus)) * at(loudness, time);
    }
    return wave;
};

/** Metal rings with tones that do not fit together. */
export const metal = (seconds: number, base: number, decay: number, loudness: number, from = 0): Wave =>
    mix(
        ...[1, 2.32, 3.87, 5.21, 7.1].map((ratio, index) =>
            tone(seconds, {
                pitch: base * ratio,
                loudness: (time) => (strike(decay / (1 + index * 0.6))(time) * loudness) / (1 + index),
                from,
                lasts: decay * 8,
            }),
        ),
    );

/** A small bell. */
export const bell = (seconds: number, pitch: number, decay: number, loudness: number, from = 0): Wave =>
    mix(
        ...[
            [1, 1],
            [2, 0.35],
            [3.01, 0.22],
            [5.4, 0.1],
        ].map(([ratio, share]) =>
            tone(seconds, {
                pitch: pitch * ratio!,
                loudness: (time) => strike(decay / ratio!)(time) * loudness * share!,
                from,
                lasts: (decay / ratio!) * 8,
            }),
        ),
    );

export const mix = (...waves: readonly Wave[]): Wave => {
    const wave = new Float32Array(Math.max(...waves.map(({ length }) => length)));
    for (const one of waves) for (let i = 0; i < one.length; i++) wave[i]! += one[i]!;
    return wave;
};

/** Joins the end to the beginning, so a loop has no click. The result is shorter by `seconds`. */
export const loop = (wave: Wave, seconds: number): Wave => {
    const fade = Math.round(seconds * SAMPLE_RATE);
    const result = wave.slice(0, wave.length - fade);
    for (let i = 0; i < fade; i++) {
        const share = i / fade;
        result[i] = wave[i]! * Math.sqrt(share) + wave[result.length + i]! * Math.sqrt(1 - share);
    }
    return result;
};
