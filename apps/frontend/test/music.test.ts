import { expect, test } from 'bun:test';
import { INSTRUMENTS, makeSample, MUSIC_VOLUME, PIECES, PLAYLISTS, readPiece, sampleFor, type Instrument, type InstrumentName } from '../src/shared/lib/sound/music';
import { SAMPLE_RATE } from '../src/shared/lib/sound/synth';

test('a score is read into notes', () => {
    const notes = readPiece({
        beatsPerMinute: 120,
        beatsPerBar: 3,
        parts: [{ instrument: 'bass', loudness: 1, score: 'A4 -:2 | C4+E4:1.5 Bb3:1.5' }],
    });
    expect(notes.map(({ at, key, seconds }) => [at, key, seconds])).toEqual([
        [0, 69, 0.5],
        [1.5, 60, 0.75],
        [1.5, 64, 0.75],
        [2.25, 58, 0.75],
    ]);
});

test('swing moves only the halves of beats', () => {
    const notes = readPiece({ beatsPerMinute: 60, beatsPerBar: 2, swing: 0.6, parts: [{ instrument: 'bass', loudness: 1, score: 'A4:0.5 A4:0.5 A4' }] });
    expect(notes.map(({ at }) => at)).toEqual([0, 0.6, 1]);
});

test('a bar with a wrong number of beats is an error', () => {
    const piece = (score: string) => ({ beatsPerMinute: 60, beatsPerBar: 4, parts: [{ instrument: 'bass' as const, loudness: 1, score }] });
    expect(() => readPiece(piece('A4:4 | A4:3'))).toThrow('Bar 2');
    expect(() => readPiece(piece('H4:4'))).toThrow('not a note');
});

test('all parts of a piece end together, and it is long enough not to tire', () => {
    for (const [name, piece] of Object.entries(PIECES)) {
        const bars = piece.parts.map(({ score }) => score.split('|').length);
        expect(new Set(bars).size, name).toBe(1);
        expect((bars[0]! * piece.beatsPerBar * 60) / piece.beatsPerMinute, name).toBeGreaterThan(55);
    }
});

test('every piece is in one playlist', () => {
    expect(Object.values(PLAYLISTS).flat().map(String).sort()).toEqual(Object.keys(PIECES).sort());
});

test('every sample starts and ends without a click', () => {
    const used = new Map<string, [InstrumentName, number]>();
    for (const piece of Object.values(PIECES))
        for (const { instrument, key } of readPiece(piece)) {
            const { sampleKey } = sampleFor(key);
            used.set(`${instrument} ${sampleKey}`, [instrument, sampleKey]);
        }
    for (const [id, [name, key]] of used) {
        const instrument: Instrument = INSTRUMENTS[name];
        // A held note comes and goes in the player.
        if (instrument.held) continue;
        const wave = makeSample(name, key);
        expect(Math.abs(wave[0]!), id).toBeLessThan(0.02);
        expect(Math.abs(wave.at(-1)!), id).toBeLessThan(0.02);
    }
});

test('the music is heard, but stays behind the sounds of the game', () => {
    const samples = new Map<string, Float32Array>();
    for (const [name, piece] of Object.entries(PIECES)) {
        const notes = readPiece(piece);
        const mixed = new Float32Array(Math.ceil((notes.at(-1)!.at + 6) * SAMPLE_RATE));
        for (const { at, instrument, key, loudness, seconds } of notes) {
            const { sampleKey, rate } = sampleFor(key);
            const id = `${instrument} ${sampleKey}`;
            const wave = samples.get(id) ?? makeSample(instrument, sampleKey);
            samples.set(id, wave);
            const start = Math.round(at * SAMPLE_RATE);
            const { held }: Instrument = INSTRUMENTS[instrument];
            const length = Math.min(wave.length / rate, held ? seconds * SAMPLE_RATE : Infinity);
            for (let i = 0; i < length; i++) mixed[start + i]! += (wave[Math.floor(i * rate)] ?? 0) * loudness;
        }
        const peak = mixed.reduce((most, value) => Math.max(most, Math.abs(value)), 0) * MUSIC_VOLUME;
        expect(peak, name).toBeGreaterThan(0.05);
        expect(peak, name).toBeLessThan(0.35);
    }
});
