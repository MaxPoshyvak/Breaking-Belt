import type { InstrumentName } from './instruments';

/**
 * Music is written as text: `G4` lasts one beat, `G4:1.5` one and a half, `G3+Bb3+D4:2` is a chord,
 * `-:2` is a rest, and `|` ends a bar.
 */
export interface Part {
    instrument: InstrumentName;
    loudness: number;
    score: string;
}

export interface Piece {
    beatsPerMinute: number;
    beatsPerBar: number;
    /** Where the half of a beat falls: 0.5 is straight, 0.6 already skips a little. */
    swing?: number;
    parts: readonly Part[];
}

export interface Note {
    /** Seconds since the start of the piece. */
    at: number;
    seconds: number;
    /** Number of the piano key as in MIDI: 69 is the A of 440 Hz. */
    key: number;
    instrument: InstrumentName;
    loudness: number;
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export const keyOf = (name: string): number => {
    const [, letter, sign, octave] = /^([A-G])([#b]?)(\d)$/.exec(name) ?? [];
    if (!letter || !octave) throw new Error(`"${name}" is not a note`);
    return (Number(octave) + 1) * 12 + STEPS[letter]! + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
};

export const pitchOf = (key: number) => 440 * 2 ** ((key - 69) / 12);

/** The same music several times. */
export const times = (count: number, score: string) => Array.from({ length: count }, () => score).join(' | ');

export const join = (...scores: readonly string[]) => scores.join(' | ');

const readPart = ({ instrument, loudness, score }: Part, { beatsPerMinute, beatsPerBar, swing = 0.5 }: Piece): Note[] => {
    const beatSeconds = 60 / beatsPerMinute;
    return score.split('|').flatMap((bar, index) => {
        let beat = 0;
        const notes = bar
            .trim()
            .split(/\s+/)
            .flatMap((word) => {
                const [names = '', length = '1'] = word.split(':');
                const beats = Number(length);
                const isHalf = Math.abs((beat % 1) - 0.5) < 1e-6;
                const at = (index * beatsPerBar + beat + (isHalf ? swing - 0.5 : 0)) * beatSeconds;
                // The first beat of a bar leads a little.
                const accent = beat === 0 ? 1 : 0.86;
                beat += beats;
                if (names === '-') return [];
                return names.split('+').map((name) => ({
                    at,
                    seconds: beats * beatSeconds,
                    key: keyOf(name),
                    instrument,
                    loudness: loudness * accent,
                }));
            });
        if (Math.abs(beat - beatsPerBar) > 1e-6) throw new Error(`Bar ${index + 1} of ${instrument} has ${beat} beats: ${bar}`);
        return notes;
    });
};

/** All notes of a piece in the order they start. */
export const readPiece = (piece: Piece): Note[] => piece.parts.flatMap((part) => readPart(part, piece)).sort((a, b) => a.at - b.at);
