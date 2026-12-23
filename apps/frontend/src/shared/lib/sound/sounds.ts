import { createRandom } from '@/shared/lib/random';
import { bell, glide, hiss, loop, metal, mix, silence, strike, swell, tone, type Wave } from './synth';

export interface Sound {
    make: () => Wave;
    volume: number;
    /** Every time the pitch is a little different, so a repeated sound does not tire. A share of the pitch. */
    vary?: number;
}

const coins = (seconds: number, count: number, seed: number, from = 0) => {
    const random = createRandom(seed);
    return mix(
        ...Array.from({ length: count }, (_, index) =>
            bell(seconds, 2300 + random() * 1700, 0.05 + random() * 0.05, 0.22, from + index * 0.055 + random() * 0.03),
        ),
    );
};

/** An engine: every turn is a soft knock. */
const engine = (seconds: number, turns: (time: number) => number, loudness: (time: number) => number) => {
    const rough = createRandom(4);
    let shake = 1;
    return mix(
        tone(seconds, { shape: 'reed', pitch: (time) => turns(time) * 2, loudness: (time) => loudness(time) * 0.3 }),
        tone(seconds, { shape: 'triangle', pitch: turns, loudness: (time) => loudness(time) * 0.6 }),
        hiss(seconds, {
            pitch: (time) => 160 + turns(time) * 4,
            keep: 'low',
            loudness: (time) => {
                if (rough() > 0.995) shake = 0.6 + rough() * 0.8;
                return loudness(time) * 0.7 * shake * (0.55 + 0.45 * Math.sin(time * turns(time) * Math.PI * 2));
            },
            seed: 8,
        }),
    );
};

/** A bird far away. */
const bird = (notes: readonly (readonly [from: number, start: number, end: number])[]) =>
    mix(
        ...notes.map(([from, start, end]) =>
            tone(0.9, {
                pitch: (time) => glide(start, end, 0.09)(time) + Math.sin(time * 190) * 90,
                loudness: (time) => Math.sin((time / 0.11) * Math.PI) * 0.5,
                lasts: 0.11,
                from,
            }),
        ),
    );

const crackles = (seconds: number, count: number, seed: number) => {
    const random = createRandom(seed);
    return mix(
        silence(seconds),
        ...Array.from({ length: count }, (_, index) =>
            hiss(seconds, {
                pitch: 900 + random() * 2600,
                focus: 3,
                loudness: ((loud) => (time: number) => strike(0.006)(time) * loud)(0.15 + random() * 0.5),
                lasts: 0.05,
                from: random() * (seconds - 0.1),
                seed: seed + index,
            }),
        ),
    );
};

export const SOUNDS = {
    /** Any button. */
    click: {
        make: () =>
            mix(
                hiss(0.08, { pitch: 2100, focus: 2, loudness: (time) => strike(0.006)(time) * 0.7 }),
                tone(0.08, { pitch: glide(520, 380, 0.05), loudness: (time) => strike(0.014)(time) * 0.4 }),
            ),
        volume: 0.35,
        vary: 0.05,
    },
    /** The claw closes on a box. */
    grab: {
        make: () =>
            mix(
                metal(0.3, 540, 0.035, 0.35),
                hiss(0.3, { pitch: 1500, focus: 1.5, loudness: (time) => strike(0.01)(time) * 0.4 }),
                // The old motor takes the weight.
                tone(0.3, { shape: 'reed', pitch: glide(70, 96, 0.25), loudness: (time) => swell(0.05, 0.05, 0.18)(time) * 0.1 }),
            ),
        volume: 0.3,
        vary: 0.12,
    },
    /** A box lands on the belt of a line. */
    drop: {
        make: () =>
            mix(
                tone(0.22, { pitch: glide(170, 78, 0.07), loudness: (time) => strike(0.045)(time) * 0.8 }),
                hiss(0.22, { pitch: 700, keep: 'low', loudness: (time) => strike(0.02)(time) * 0.5 }),
            ),
        volume: 0.2,
        vary: 0.1,
    },
    /** A box burns. Quiet, because it happens nearly every second. */
    burn: {
        make: () =>
            mix(
                hiss(0.8, {
                    pitch: (time) => 260 + 620 * swell(0.12, 0.02, 0.6)(time),
                    focus: 0.7,
                    loudness: (time) => swell(0.09, 0.05, 0.6)(time) * 0.6,
                    seed: 3,
                }),
                crackles(0.8, 9, 31),
            ),
        volume: 0.09,
        vary: 0.15,
    },
    /** The packer pulls a box in. */
    pull: {
        make: () =>
            hiss(0.45, {
                pitch: glide(500, 1900, 0.38),
                focus: 1.4,
                loudness: (time) => swell(0.28, 0.02, 0.12)(time) * 0.5,
                seed: 5,
            }),
        volume: 0.2,
        vary: 0.08,
    },
    /** The press comes down on a pack, and the steam goes out. */
    press: {
        make: () =>
            mix(
                tone(0.8, { pitch: glide(130, 48, 0.1), loudness: (time) => strike(0.08)(time) }),
                metal(0.8, 310, 0.05, 0.25),
                hiss(0.8, { pitch: 3600, keep: 'high', loudness: (time) => swell(0.03, 0.08, 0.5)(time) * 0.14, from: 0.09, seed: 6 }),
            ),
        volume: 0.22,
        vary: 0.05,
    },
    /** The scanner reads a box: a short clean beep. */
    scan: {
        make: () =>
            mix(
                tone(0.22, { pitch: 1480, loudness: (time) => swell(0.008, 0.05, 0.06)(time) * 0.35 }),
                hiss(0.22, { pitch: 4200, keep: 'high', loudness: (time) => swell(0.06, 0.02, 0.1)(time) * 0.05, seed: 17 }),
            ),
        volume: 0.12,
        vary: 0.03,
    },
    /** Two parts become a product: the gears turn, and it lands on the belt. */
    combine: {
        make: () =>
            mix(
                ...[0, 0.07, 0.14].map((from) => metal(0.9, 420, 0.014, 0.25, from)),
                tone(0.9, { pitch: glide(150, 66, 0.09), loudness: (time) => strike(0.06)(time) * 0.8, from: 0.22 }),
                bell(0.9, 784, 0.16, 0.2, 0.24),
                bell(0.9, 1175, 0.18, 0.16, 0.31),
            ),
        volume: 0.24,
        vary: 0.05,
    },
    /** The notifier has written to the player. */
    notify: {
        make: () => mix(bell(0.7, 988, 0.12, 0.45), bell(0.7, 1319, 0.2, 0.45, 0.1)),
        volume: 0.11,
    },
    /** A rare box is on the belt or in the claw. */
    rare: {
        make: () =>
            mix(
                ...[659, 831, 988, 1319, 1661].map((pitch, index) => bell(2.2, pitch, 0.5, 0.35, index * 0.085)),
                hiss(2.2, { pitch: 5200, keep: 'high', loudness: (time) => swell(0.5, 0.1, 1.3)(time) * 0.025, seed: 9 }),
            ),
        volume: 0.34,
    },
    /** A box lands in the truck, on the counter or on the shelf. */
    load: {
        make: () =>
            mix(
                tone(0.16, { pitch: glide(290, 190, 0.05), loudness: (time) => strike(0.028)(time) * 0.8 }),
                hiss(0.16, { pitch: 1100, focus: 1.2, loudness: (time) => strike(0.01)(time) * 0.5, seed: 11 }),
            ),
        volume: 0.4,
        vary: 0.14,
    },
    /** The old cash register. */
    sale: {
        make: () =>
            mix(
                hiss(1.3, { pitch: 900, focus: 1.5, loudness: (time) => strike(0.02)(time) * 0.6 }),
                metal(1.3, 260, 0.04, 0.3),
                bell(1.3, 1568, 0.32, 0.4, 0.1),
                bell(1.3, 2093, 0.3, 0.3, 0.13),
                coins(1.3, 7, 77, 0.24),
            ),
        volume: 0.42,
    },
    /** The black market pays in coins. */
    coins: { make: () => mix(coins(0.9, 8, 41), hiss(0.9, { pitch: 500, keep: 'low', loudness: (time) => strike(0.03)(time) * 0.4 })), volume: 0.4 },
    truckLeaves: {
        make: () =>
            mix(
                // The brakes let the air out, then it drives off.
                hiss(4, { pitch: 2800, keep: 'high', loudness: (time) => swell(0.01, 0.06, 0.4)(time) * 0.16, seed: 13 }),
                engine(
                    4,
                    (time) => 27 + 21 * Math.min(1, Math.max(0, time - 0.6) / 1.6),
                    (time) => Math.min(1, time / 0.25) * Math.max(0, 1 - Math.max(0, time - 1.2) / 2.7) ** 1.5 * 0.8,
                ),
            ),
        volume: 0.4,
    },
    truckArrives: {
        make: () =>
            mix(
                engine(3, (time) => 46 - 19 * Math.min(1, time / 1.9), (time) => swell(1.1, 0.7, 1)(time) * 0.7),
                hiss(3, { pitch: 2800, keep: 'high', loudness: (time) => swell(0.01, 0.08, 0.45)(time) * 0.15, from: 1.95, seed: 13 }),
                ...[349, 440].map((pitch) =>
                    tone(3, { shape: 'reed', pitch, loudness: (time) => swell(0.02, 0.12, 0.1)(time) * 0.09, from: 2.35 }),
                ),
            ),
        volume: 0.36,
    },
    /** Something is bought: a wrench and three clean notes. */
    upgrade: {
        make: () =>
            mix(
                ...[0, 0.07, 0.14, 0.21].map((from) => metal(1.6, 880, 0.012, 0.3, from)),
                ...[523, 659, 784, 1047].map((pitch, index) =>
                    mix(
                        tone(1.6, { shape: 'triangle', pitch, loudness: (time) => strike(0.18)(time) * 0.35, from: 0.3 + index * 0.09 }),
                        bell(1.6, pitch * 2, 0.22, 0.1, 0.3 + index * 0.09),
                    ),
                ),
            ),
        volume: 0.4,
    },
    /** The factory says no. */
    refuse: {
        make: () =>
            mix(
                ...[196, 147].map((pitch, index) =>
                    tone(0.45, { shape: 'reed', pitch, loudness: (time) => swell(0.01, 0.07, 0.09)(time) * 0.35, from: index * 0.14 }),
                ),
            ),
        volume: 0.3,
    },
    /** From the factory to the warehouse and back. */
    slide: {
        make: () =>
            hiss(0.5, {
                pitch: (time) => 300 + 900 * Math.sin((Math.min(time, 0.5) / 0.5) * Math.PI),
                focus: 0.7,
                loudness: (time) => Math.sin((Math.min(time, 0.5) / 0.5) * Math.PI) ** 2 * 0.5,
                seed: 15,
            }),
        volume: 0.3,
        vary: 0.05,
    },
    birdA: { make: () => bird([[0, 3100, 3900], [0.14, 3900, 3300], [0.3, 3200, 4100]]), volume: 0.05, vary: 0.12 },
    birdB: { make: () => bird([[0, 2500, 2200], [0.2, 2500, 2200], [0.4, 2700, 2100]]), volume: 0.05, vary: 0.12 },
    /** Something falls far away in the warehouse. */
    clank: { make: () => mix(metal(1, 210, 0.16, 0.3), metal(1, 330, 0.1, 0.12, 0.12)), volume: 0.09, vary: 0.25 },
} as const satisfies Record<string, Sound>;

export type SoundName = keyof typeof SOUNDS;

/** The rollers of a belt knock quietly, twice a second. */
const rollers = (seconds: number, loudness: number) =>
    mix(
        ...Array.from({ length: Math.floor(seconds * 2) }, (_, index) =>
            hiss(seconds, {
                pitch: index % 4 ? 420 : 340,
                focus: 3,
                loudness: (time) => strike(0.03, 0.006)(time) * loudness * (index % 2 ? 0.6 : 1),
                lasts: 0.25,
                from: index / 2,
                seed: 60 + (index % 5),
            }),
        ),
    );

/** What is heard all the time, very quietly. */
export const AMBIENCES = {
    factory: {
        make: () =>
            loop(
                mix(
                    hiss(9, { pitch: 130, keep: 'low', loudness: 0.5, seed: 20 }),
                    tone(9, { pitch: 55, loudness: (time) => 0.1 + 0.03 * Math.sin((time * Math.PI * 2) / 4) }),
                    tone(9, { pitch: 110.25, loudness: 0.035 }),
                    rollers(9, 0.32),
                    crackles(9, 34, 90),
                ),
                1,
            ),
        volume: 0.16,
    },
    warehouse: {
        make: () =>
            loop(
                mix(
                    hiss(9, { pitch: 95, keep: 'low', loudness: 0.6, seed: 24 }),
                    tone(9, { pitch: 100, loudness: 0.028 }),
                    tone(9, { pitch: 200.25, loudness: 0.01 }),
                    rollers(9, 0.12),
                ),
                1,
            ),
        volume: 0.3,
    },
} as const satisfies Record<string, Sound>;

export type Place = keyof typeof AMBIENCES;
/** Seldom sounds of a place. */
export const FAR_AWAY: Record<Place, readonly SoundName[]> = { factory: ['birdA', 'birdB'], warehouse: ['clank'] };
