import { seasonAt } from '@/shared/lib/season';
import type * as Music from './music';
import type { Instrument, InstrumentName, Note, PieceName } from './music';
import { speakers } from './speakers';

/** Notes are given to the browser this long before they are heard, so a slow frame does not break the rhythm. */
const AHEAD_SECONDS = 2;
const CHECK_MS = 500;
/** Later than this a note is left out: a bunch of late notes sounds worse than a gap. */
const LATE_SECONDS = 0.1;
/** Between two pieces only the factory is heard. */
const PAUSE_MS = { min: 8_000, max: 16_000 };

type Library = typeof Music & { rate: number };

/** From one switch on to the switch off. Everything it plays goes through its own `output`. */
interface Run {
    output: GainNode;
    timer?: ReturnType<typeof setTimeout>;
}

/** Plays the notes of the background music one by one, so only short samples are kept in memory, not whole recordings. */
class MusicPlayer {
    private context: AudioContext | null = null;
    private library: Library | null = null;
    private readonly samples = new Map<string, AudioBuffer>();
    private last: PieceName | null = null;
    private run: Run | null = null;

    setOn(isOn: boolean) {
        if (isOn === (this.run !== null)) return;
        if (isOn) void this.start();
        else this.stop();
    }

    private async start() {
        const { context, input } = speakers.open('music');
        this.context = context;
        const run: Run = { output: context.createGain() };
        run.output.connect(input);
        this.run = run;
        if (!this.library) {
            const [music, { SAMPLE_RATE }] = await Promise.all([import('./music'), import('./synth')]);
            this.library = { ...music, rate: SAMPLE_RATE };
        }
        run.output.gain.value = this.library.MUSIC_VOLUME;
        void this.playNext(run);
    }

    private stop() {
        const { context, run } = this;
        this.run = null;
        if (!context || !run) return;
        clearTimeout(run.timer);
        run.output.gain.setTargetAtTime(0, context.currentTime, 0.08);
        setTimeout(() => run.output.disconnect(), 1_000);
        speakers.close('music');
    }

    private async playNext(run: Run) {
        const { PIECES, PLAYLISTS, readPiece, sampleFor } = this.library!;
        const playlist = PLAYLISTS[seasonAt(Date.now()) ?? 'usual'];
        // -1 when nothing was played or the season has changed: then the first one.
        const name = playlist[(playlist.indexOf(this.last!) + 1) % playlist.length]!;
        const notes = readPiece(PIECES[name]);
        for (const { instrument, key } of notes) {
            const { sampleKey } = sampleFor(key);
            if (this.samples.has(`${instrument} ${sampleKey}`)) continue;
            // Between frames, so the game does not stop.
            await new Promise((resolve) => setTimeout(resolve, 10));
            if (this.run !== run) return;
            this.sampleOf(instrument, sampleKey);
        }
        if (this.run !== run) return;
        this.last = name;
        this.playFrom(run, notes, 0, this.context!.currentTime + 0.2);
    }

    /** The clock of the context stands still in a hidden tab, and the music waits with it. */
    private playFrom(run: Run, notes: readonly Note[], next: number, startsAt: number) {
        const now = this.context!.currentTime;
        while (next < notes.length && startsAt + notes[next]!.at < now + AHEAD_SECONDS) {
            const note = notes[next++]!;
            if (startsAt + note.at > now - LATE_SECONDS) this.playNote(run, note, startsAt + note.at);
        }
        run.timer =
            next < notes.length
                ? setTimeout(() => this.playFrom(run, notes, next, startsAt), CHECK_MS)
                : setTimeout(
                      () => void this.playNext(run),
                      AHEAD_SECONDS * 1_000 + PAUSE_MS.min + Math.random() * (PAUSE_MS.max - PAUSE_MS.min),
                  );
    }

    private playNote(run: Run, { instrument: name, key, loudness, seconds }: Note, at: number) {
        const context = this.context!;
        const { INSTRUMENTS, sampleFor } = this.library!;
        const instrument: Instrument = INSTRUMENTS[name];
        const { sampleKey, rate } = sampleFor(key);
        const source = context.createBufferSource();
        source.buffer = this.sampleOf(name, sampleKey);
        source.playbackRate.value = rate;
        const gain = context.createGain();
        // A hand never hits twice the same way.
        const level = loudness * (0.9 + Math.random() * 0.2);
        if (instrument.held) {
            const { attack, release } = instrument.held;
            gain.gain.setValueAtTime(0, at);
            gain.gain.linearRampToValueAtTime(level, at + attack);
            gain.gain.setValueAtTime(level, at + Math.max(attack, seconds));
            gain.gain.linearRampToValueAtTime(0, at + Math.max(attack, seconds) + release);
        } else gain.gain.value = level;
        const panner = context.createStereoPanner();
        panner.pan.value = instrument.pan;
        source.connect(gain).connect(panner).connect(run.output);
        source.start(at);
    }

    private sampleOf(instrument: InstrumentName, sampleKey: number): AudioBuffer {
        const id = `${instrument} ${sampleKey}`;
        let sample = this.samples.get(id);
        if (!sample) {
            const { makeSample, rate } = this.library!;
            const wave = makeSample(instrument, sampleKey);
            sample = this.context!.createBuffer(1, wave.length, rate);
            sample.copyToChannel(wave, 0);
            this.samples.set(id, sample);
        }
        return sample;
    }
}

const player = new MusicPlayer();

/** For the setting of the player, see `setting.ts`. */
export const setMusicOn = (isOn: boolean) => player.setOn(isOn);
