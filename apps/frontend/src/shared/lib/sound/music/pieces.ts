import { join, times, type Piece } from './score';

/** Chords for the accompaniment, from the lowest note up. The first one is the bass. */
const CHORDS = {
    A7: ['A2', 'G3', 'C#4', 'E4'],
    Bb: ['Bb2', 'F3', 'Bb3', 'D4'],
    C: ['C3', 'G3', 'C4', 'E4'],
    C7: ['C3', 'G3', 'Bb3', 'E4'],
    D7: ['D3', 'A3', 'C4', 'F#4'],
    E7: ['E3', 'G#3', 'B3', 'D4'],
    Eb: ['Eb3', 'G3', 'Bb3', 'Eb4'],
    F: ['F2', 'A3', 'C4', 'F4'],
    G: ['G2', 'G3', 'B3', 'D4'],
    G7: ['G2', 'F3', 'B3', 'D4'],
    Gm: ['G2', 'G3', 'Bb3', 'D4'],
} as const;
type Chord = keyof typeof CHORDS;

/** The bass and the chord take turns, two beats for every chord: the step of a polka. */
const polkaBass = (halves: readonly Chord[]) => pairs(halves.map((chord) => `${CHORDS[chord][0]} -`));
const polkaChords = (halves: readonly Chord[]) => pairs(halves.map((chord) => `- ${CHORDS[chord].slice(1).join('+')}`));
const pairs = (halves: readonly string[]) =>
    halves.flatMap((half, index) => (index % 2 ? [] : [`${half} ${halves[index + 1]}`])).join(' | ');
const wholeBars = (chords: readonly Chord[]) => chords.flatMap((chord) => [chord, chord]);

const waltzBass = (chords: readonly Chord[]) => chords.map((chord) => `${CHORDS[chord][0]} -:2`).join(' | ');
const waltzChords = (chords: readonly Chord[]) =>
    chords.map((chord) => ((notes) => `- ${notes} ${notes}`)(CHORDS[chord].slice(1).join('+'))).join(' | ');

/** The quiet drums of a polka. The key of a drum means nothing. */
const polkaDrums = (bars: number) =>
    [
        { instrument: 'kick', loudness: 0.3, score: times(bars, 'C3 - C3 -') },
        { instrument: 'brush', loudness: 0.13, score: times(bars, '- C5 - C5:0.5 C5:0.5') },
    ] as const;

const SHCHEDRYK_PATTERN = 'Bb4 A4:0.5 Bb4:0.5 G4';
const SHCHEDRYK_HIGH = 'D5 C5:0.5 D5:0.5 Bb4';
const SHCHEDRYK_PEAK =
    'G5 G5:0.5 G5:0.5 F5:0.5 Eb5:0.5 | D5 D5:0.5 D5:0.5 C5:0.5 Bb4:0.5 | C5 C5:0.5 C5:0.5 D5:0.5 C5:0.5 | G4 G4:0.5 G4:0.5 G4';
const SHCHEDRYK_RUN = 'D4:0.5 E4:0.5 F#4:0.5 G4:0.5 A4:0.5 Bb4:0.5 | C5 D5:0.5 C5:0.5 Bb4';
const SHCHEDRYK_ROUND = join(times(4, SHCHEDRYK_HIGH), times(2, SHCHEDRYK_PEAK), times(2, SHCHEDRYK_RUN), times(4, SHCHEDRYK_PATTERN));
const SHCHEDRYK_ROUND_CHORDS: readonly Chord[] = [
    ...(['Bb', 'Gm', 'Eb', 'Bb', 'Eb', 'Bb', 'F', 'Gm', 'Eb', 'Bb', 'F', 'Gm'] as const),
    ...(['D7', 'Gm', 'D7', 'Gm', 'Gm', 'Eb', 'Bb', 'Gm'] as const),
];
/** Mostly major chords under a minor tune: that is what makes it merry. */
const SHCHEDRYK_CHORDS: readonly Chord[] = [
    ...(['Gm', 'Eb', 'Bb', 'Gm', 'Gm', 'Eb', 'Bb', 'Gm'] as const),
    ...SHCHEDRYK_ROUND_CHORDS,
    ...SHCHEDRYK_ROUND_CHORDS,
    ...(['Gm', 'Eb', 'Bb', 'Gm'] as const),
];

/** "Shchedryk" by Mykola Leontovych (1877-1921), known in English as "Carol of the Bells". The arrangement is ours. */
const shchedryk: Piece = {
    beatsPerMinute: 180,
    beatsPerBar: 3,
    parts: [
        {
            instrument: 'musicBox',
            loudness: 0.42,
            score: join(times(12, SHCHEDRYK_PATTERN), SHCHEDRYK_ROUND, SHCHEDRYK_ROUND, times(4, SHCHEDRYK_PATTERN), 'G4 D5 G5 | G5+B5:3'),
        },
        {
            // The second time the tune gets a wooden echo.
            instrument: 'xylophone',
            loudness: 0.24,
            score: join(times(32, '-:3'), SHCHEDRYK_ROUND, times(4, SHCHEDRYK_PATTERN), 'G4 D5 G5 | G4+B4+D5:3'),
        },
        {
            instrument: 'chime',
            loudness: 0.12,
            score: join(times(4, '-:3'), times(2, 'G5:3 | -:3 | D5:3 | -:3'), times(20, 'D6:3 | -:3'), times(4, '-:3'), '-:3 | G5+D6:3'),
        },
        { instrument: 'bass', loudness: 0.42, score: join(times(4, '-:3'), waltzBass(SHCHEDRYK_CHORDS), 'G2 -:2 | G2:3') },
        { instrument: 'kalimba', loudness: 0.12, score: join(times(4, '-:3'), waltzChords(SHCHEDRYK_CHORDS), times(2, '-:3')) },
        { instrument: 'sleigh', loudness: 0.09, score: join(times(4, 'C5 -:2'), times(52, 'C5 C5:0.5 C5:0.5 C5'), times(2, 'C5 -:2')) },
        { instrument: 'kick', loudness: 0.28, score: join(times(4, '-:3'), times(53, 'C3 -:2'), '-:3') },
    ],
};

const JINGLE_VERSE = join(
    'D4 B4 A4 G4 | D4:3 D4:0.5 D4:0.5 | D4 B4 A4 G4 | E4:4',
    'E4 C5 B4 A4 | F#4:4 | D5 D5 C5 A4 | B4:4',
    'D4 B4 A4 G4 | D4:4 | D4 B4 A4 G4 | E4:3 E4',
    'E4 C5 B4 A4 | D5 D5 D5 D5 | E5 D5 C5 A4 | G4:2 D5:2',
);
const JINGLE_END = 'C5 C5 C5:1.5 C5:0.5 | C5 B4 B4 B4:0.5 B4:0.5 | D5 D5 C5 A4 | G4:4';
const JINGLE_CHORUS = join(
    'B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:0.5 | B4:4',
    'C5 C5 C5:1.5 C5:0.5 | C5 B4 B4 B4:0.5 B4:0.5 | B4 A4 A4 B4 | A4:2 D5:2',
    'B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:0.5 | B4:4',
    JINGLE_END,
);
const JINGLE_VERSE_CHORDS: readonly Chord[] = ['G', 'G', 'G', 'C', 'C', 'D7', 'D7', 'G', 'G', 'G', 'G', 'C', 'C', 'G', 'D7', 'G'];
const JINGLE_END_CHORDS: readonly Chord[] = ['C', 'G', 'D7', 'G'];
const JINGLE_CHORUS_CHORDS: readonly Chord[] = ['G', 'G', 'G', 'G', 'C', 'G', 'A7', 'D7', 'G', 'G', 'G', 'G', ...JINGLE_END_CHORDS];
const JINGLE_CHORDS = wholeBars([...JINGLE_END_CHORDS, ...JINGLE_VERSE_CHORDS, ...JINGLE_CHORUS_CHORDS, ...JINGLE_CHORUS_CHORDS]);

/** "Jingle Bells" by James Lord Pierpont (1857). The arrangement is ours. */
const jingleBells: Piece = {
    beatsPerMinute: 200,
    beatsPerBar: 4,
    swing: 0.58,
    parts: [
        { instrument: 'xylophone', loudness: 0.34, score: join(times(4, '-:4'), JINGLE_VERSE, times(16, '-:4'), JINGLE_CHORUS) },
        { instrument: 'musicBox', loudness: 0.42, score: join(JINGLE_END, times(16, '-:4'), JINGLE_CHORUS, JINGLE_CHORUS) },
        {
            instrument: 'chime',
            loudness: 0.1,
            score: join(
                times(36, '-:4'),
                'B5 B5 B5:2 | B5 B5 B5:2 | B5 D6 G5:2 | B5:4 | C6 C6 C6:2 | C6 B5 B5:2 | A5:2 B5:2 | A5:2 D6:2',
                'B5 B5 B5:2 | B5 B5 B5:2 | B5 D6 G5:2 | B5:4 | C6 C6 C6:2 | C6 B5 B5:2 | D6 D6 C6 A5 | G5+D6:4',
            ),
        },
        { instrument: 'bass', loudness: 0.42, score: polkaBass(JINGLE_CHORDS) },
        { instrument: 'kalimba', loudness: 0.14, score: polkaChords(JINGLE_CHORDS) },
        { instrument: 'sleigh', loudness: 0.09, score: times(52, 'C5 C5 C5 C5') },
        ...polkaDrums(52),
    ],
};

const HALLS_TUNE = 'C5:1.5 Bb4:0.5 A4 G4 | F4 G4 A4 F4 | G4:0.5 A4:0.5 Bb4:0.5 G4:0.5 A4:1.5 G4:0.5 | F4 E4 F4:2';
const HALLS_END = 'C5:1.5 Bb4:0.5 A4 G4 | F4 G4 A4 F4 | D5:0.5 D5:0.5 D5:0.5 D5:0.5 C5:1.5 Bb4:0.5 | A4 G4 F4:2';
const HALLS_VERSE = join(
    times(2, HALLS_TUNE),
    'G4:1.5 A4:0.5 Bb4 G4 | A4:1.5 Bb4:0.5 C5 G4 | A4:0.5 B4:0.5 C5 D5:0.5 E5:0.5 F5 | E5 D5 C5:2',
    HALLS_END,
);
const HALLS_TUNE_CHORDS: readonly Chord[] = ['F', 'F', 'F', 'F', 'C7', 'F', 'C7', 'F'];
const HALLS_END_CHORDS: readonly Chord[] = ['F', 'F', 'F', 'F', 'Bb', 'F', 'C7', 'F'];
const HALLS_VERSE_CHORDS: readonly Chord[] = [
    ...HALLS_TUNE_CHORDS,
    ...HALLS_TUNE_CHORDS,
    ...(['C7', 'C7', 'F', 'F', 'C', 'G7', 'C', 'C7'] as const),
    ...HALLS_END_CHORDS,
];
const HALLS_CHORDS = [...HALLS_END_CHORDS, ...HALLS_VERSE_CHORDS, ...HALLS_VERSE_CHORDS, ...HALLS_VERSE_CHORDS];

/** "Deck the Halls", the old Welsh tune "Nos Galan" (18th century). The arrangement is ours. */
const deckTheHalls: Piece = {
    beatsPerMinute: 184,
    beatsPerBar: 4,
    parts: [
        { instrument: 'musicBox', loudness: 0.4, score: join(HALLS_END, HALLS_VERSE, times(16, '-:4'), HALLS_VERSE) },
        { instrument: 'whistle', loudness: 0.2, score: join(times(20, '-:4'), HALLS_VERSE, times(16, '-:4')) },
        { instrument: 'xylophone', loudness: 0.28, score: join(times(36, '-:4'), HALLS_VERSE) },
        { instrument: 'bass', loudness: 0.42, score: polkaBass(HALLS_CHORDS) },
        { instrument: 'kalimba', loudness: 0.14, score: polkaChords(HALLS_CHORDS) },
        { instrument: 'sleigh', loudness: 0.08, score: times(52, 'C5 C5 C5 C5:0.5 C5:0.5') },
        ...polkaDrums(52),
    ],
};

const MEADOW_TUNE = join(
    'G4 C5:0.5 C5:0.5 E5 C5 | G5:1.5 E5:0.5 C5:2 | A5 A5:0.5 G5:0.5 F5 A5 | G5:3 E5',
    'F5 F5:0.5 E5:0.5 D5 F5 | E5 E5:0.5 D5:0.5 C5 E5 | D5 F#5 A5 F#5 | G5:3 -',
    'G4 C5:0.5 C5:0.5 E5 C5 | G5:1.5 E5:0.5 C5:2 | A5 A5:0.5 G5:0.5 F5 A5 | G5:2 E5:2',
    'F5 E5:0.5 D5:0.5 F5 A5 | G5 F5:0.5 E5:0.5 D5 B4 | C5 E5:0.5 G5:0.5 C6 G5 | C5:2 -:2',
);
const MEADOW_MIDDLE = join(
    'A5:1.5 F5:0.5 C5 F5 | G5:1.5 E5:0.5 C5 E5 | F5 D5 B4 D5 | E5:2 C5:2',
    'A5:1.5 F5:0.5 C5 F5 | G5:1.5 E5:0.5 C5 E5 | F#5 A5:0.5 F#5:0.5 D5 F#5 | G5 G5:0.5 A5:0.5 B5 D5',
);
const MEADOW_TUNE_CHORDS: readonly Chord[] = ['C', 'C', 'F', 'C', 'F', 'C', 'D7', 'G7', 'C', 'C', 'F', 'C', 'F', 'G7', 'C', 'C'];
const MEADOW_CHORDS = wholeBars([
    ...(['C', 'F', 'G7', 'C'] as const),
    ...MEADOW_TUNE_CHORDS,
    ...(['F', 'C', 'G7', 'C', 'F', 'C', 'D7', 'G7'] as const),
    ...MEADOW_TUNE_CHORDS,
]);

/** Somebody walks over the grass and whistles. */
const meadow: Piece = {
    beatsPerMinute: 138,
    beatsPerBar: 4,
    swing: 0.62,
    parts: [
        { instrument: 'whistle', loudness: 0.22, score: join(times(4, '-:4'), MEADOW_TUNE, times(8, '-:4'), MEADOW_TUNE) },
        { instrument: 'xylophone', loudness: 0.32, score: join(times(20, '-:4'), MEADOW_MIDDLE, MEADOW_TUNE) },
        { instrument: 'bass', loudness: 0.44, score: polkaBass(MEADOW_CHORDS) },
        { instrument: 'kalimba', loudness: 0.17, score: polkaChords(MEADOW_CHORDS) },
        ...polkaDrums(44),
    ],
};

const GEARS_TUNE = join(
    'B4:0.5 D5:0.5 G5 D5:0.5 B4:0.5 D5 | B4:0.5 D5 B4:0.5 G4:2 | C5:0.5 E5:0.5 G5 E5:0.5 C5:0.5 E5 | D5:0.5 B4 D5:0.5 G5:2',
    'B4:0.5 D5:0.5 G5 D5:0.5 B4:0.5 D5 | E5:0.5 G#5 E5:0.5 B4:2 | C#5:0.5 E5:0.5 G5 F#5:0.5 E5:0.5 C#5 | D5 F#5:0.5 A5:0.5 D5:2',
    'B4:0.5 D5:0.5 G5 D5:0.5 B4:0.5 D5 | B4:0.5 D5 B4:0.5 G4:2 | C5:0.5 E5:0.5 G5 E5:0.5 C5:0.5 E5 | D5:0.5 F5 D5:0.5 B4:2',
    'C5 E5 G5 E5 | D5 G5:0.5 B5:0.5 G5 D5 | C5:0.5 D5:0.5 F#5 A5:0.5 F#5:0.5 D5 | G5 -:0.5 D5:0.5 G5 -',
);
const GEARS_MIDDLE = join(
    'G5:1.5 E5:0.5 G5 E5 | D5:1.5 B4:0.5 D5 B4 | C5 A4:0.5 C5:0.5 F#5 A5 | G5:2 B4:2',
    'G5:1.5 E5:0.5 C6 G5 | D5:1.5 B4:0.5 G5 D5 | E5 C#5:0.5 E5:0.5 G5 E5 | F#5 A5 D5:2',
);
const GEARS_TUNE_CHORDS: readonly Chord[] = ['G', 'G', 'C', 'G', 'G', 'E7', 'A7', 'D7', 'G', 'G', 'C', 'G7', 'C', 'G', 'D7', 'G'];
const GEARS_CHORDS = wholeBars([
    ...(['G', 'C', 'D7', 'G'] as const),
    ...GEARS_TUNE_CHORDS,
    ...(['C', 'G', 'D7', 'G', 'C', 'G', 'A7', 'D7'] as const),
    ...GEARS_TUNE_CHORDS,
]);

/** An old machine in a very good mood. */
const gears: Piece = {
    beatsPerMinute: 156,
    beatsPerBar: 4,
    parts: [
        { instrument: 'xylophone', loudness: 0.36, score: join(times(4, '-:4'), GEARS_TUNE, times(8, '-:4'), GEARS_TUNE) },
        { instrument: 'musicBox', loudness: 0.34, score: join(times(20, '-:4'), GEARS_MIDDLE, GEARS_TUNE) },
        { instrument: 'bass', loudness: 0.44, score: polkaBass(GEARS_CHORDS) },
        { instrument: 'kalimba', loudness: 0.16, score: polkaChords(GEARS_CHORDS) },
        { instrument: 'gear', loudness: 0.08, score: times(44, 'C5 -:0.5 C5:0.5 C5 -') },
        ...polkaDrums(44),
    ],
};

export const PIECES = { deckTheHalls, jingleBells, shchedryk, meadow, gears } as const satisfies Record<string, Piece>;
export type PieceName = keyof typeof PIECES;
