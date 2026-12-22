import type * as Sounds from './sounds';
import type { Place, SoundName } from './sounds';

/** The same sound does not start again sooner than this, so many boxes at once are not a wall of noise. */
const REPEAT_MS = 45;
const FADE_SECONDS = 0.6;
const LOOP_FADE_SECONDS = 1.2;
/** Between two far away sounds. */
const FAR_MS = { min: 9_000, max: 26_000 };

type Library = typeof Sounds & { rate: number };

export interface PlayOptions {
    /** -1 is the left edge of the screen, 1 is the right one. */
    pan?: number;
    /** 1 is the usual pitch. */
    pitch?: number;
}

/**
 * Plays the sounds of the game. Nothing is made or loaded until the player turns the sound on.
 * Browsers allow sound only after a click or a key, so until then it waits.
 */
class SoundPlayer {
    private context: AudioContext | null = null;
    private output: GainNode | null = null;
    private library: Library | null = null;
    private readonly buffers = new Map<string, AudioBuffer>();
    private readonly playedAt = new Map<SoundName, number>();
    private place: Place | null = null;
    private ambience: { place: Place; source: AudioBufferSourceNode; gain: GainNode } | null = null;
    private farTimer: ReturnType<typeof setTimeout> | undefined;
    private isOn = false;

    setOn(isOn: boolean) {
        if (isOn === this.isOn) return;
        this.isOn = isOn;
        if (isOn) void this.start();
        else this.stop();
    }

    /** Call it from a click or a key: the browser may have been waiting for one. */
    wake() {
        if (this.isOn && this.context?.state === 'suspended' && !document.hidden) void this.context.resume();
    }

    setPlace(place: Place) {
        this.place = place;
        this.updateAmbience();
    }

    play(name: SoundName, { pan = 0, pitch = 1 }: PlayOptions = {}) {
        const { context, output, library } = this;
        if (!this.isOn || !context || !output || !library || context.state !== 'running') return;
        const now = performance.now();
        if (now - (this.playedAt.get(name) ?? -Infinity) < REPEAT_MS) return;
        this.playedAt.set(name, now);

        const sound: { volume: number; vary?: number } = library.SOUNDS[name];
        const source = context.createBufferSource();
        source.buffer = this.bufferOf(name);
        source.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * (sound.vary ?? 0));
        const gain = context.createGain();
        gain.gain.value = sound.volume;
        const panner = context.createStereoPanner();
        panner.pan.value = Math.min(1, Math.max(-1, pan)) * 0.6;
        source.connect(gain).connect(panner).connect(output);
        source.start();
    }

    private async start() {
        // Before anything is awaited: Safari allows it only inside the click itself.
        if (!this.context) {
            this.context = new AudioContext();
            this.output = this.connectOutput(this.context);
            document.addEventListener('visibilitychange', this.onVisibility);
        }
        if (!document.hidden) void this.context.resume();
        if (!this.library) {
            const [sounds, { SAMPLE_RATE }] = await Promise.all([import('./sounds'), import('./synth')]);
            this.library = { ...sounds, rate: SAMPLE_RATE };
            // The first sale should not wait for its own sound.
            void this.prepare();
        }
        // It may have been turned off again while the code was loading.
        if (!this.isOn) return;
        this.output!.gain.setTargetAtTime(1, this.context.currentTime, 0.1);
        this.updateAmbience();
        this.planFarSound();
    }

    private stop() {
        clearTimeout(this.farTimer);
        const { context, output } = this;
        if (!context || !output) return;
        output.gain.setTargetAtTime(0, context.currentTime, 0.05);
        setTimeout(() => {
            if (!this.isOn) void context.suspend();
        }, 400);
    }

    private readonly onVisibility = () => {
        if (document.hidden) void this.context?.suspend();
        else if (this.isOn) void this.context?.resume();
    };

    /** Everything goes through a small room and a limiter, so the sounds belong to one place and are never sharp. */
    private connectOutput(context: AudioContext): GainNode {
        const output = context.createGain();
        output.gain.value = 0;
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -14;
        limiter.ratio.value = 6;
        const room = context.createConvolver();
        room.buffer = this.makeRoom(context);
        const wet = context.createGain();
        wet.gain.value = 0.22;
        output.connect(limiter);
        output.connect(room).connect(wet).connect(limiter);
        limiter.connect(context.destination);
        return output;
    }

    private makeRoom(context: AudioContext): AudioBuffer {
        const length = Math.round(context.sampleRate * 0.55);
        const room = context.createBuffer(2, length, context.sampleRate);
        for (const channel of [0, 1]) {
            const data = room.getChannelData(channel);
            let soft = 0;
            for (let i = 0; i < length; i++) {
                // Far echoes lose their high tones.
                soft += (Math.random() * 2 - 1 - soft) * (0.7 - 0.5 * (i / length));
                data[i] = soft * (1 - i / length) ** 3;
            }
        }
        return room;
    }

    private bufferOf(name: SoundName | Place): AudioBuffer {
        let buffer = this.buffers.get(name);
        if (!buffer) {
            const { SOUNDS, AMBIENCES, rate } = this.library!;
            const wave = (name in AMBIENCES ? AMBIENCES[name as Place] : SOUNDS[name as SoundName]).make();
            buffer = this.context!.createBuffer(1, wave.length, rate);
            buffer.copyToChannel(wave, 0);
            this.buffers.set(name, buffer);
        }
        return buffer;
    }

    /** Makes the sounds one by one between frames. */
    private async prepare() {
        for (const name of Object.keys(this.library!.SOUNDS) as SoundName[]) {
            await new Promise((resolve) => setTimeout(resolve, 30));
            this.bufferOf(name);
        }
    }

    private updateAmbience() {
        const { context, output, library, place } = this;
        if (!this.isOn || !context || !output || !library || !place || this.ambience?.place === place) return;
        const now = context.currentTime;
        if (this.ambience) {
            this.ambience.gain.gain.setTargetAtTime(0, now, FADE_SECONDS / 3);
            this.ambience.source.stop(now + FADE_SECONDS * 2);
        }
        const source = context.createBufferSource();
        source.buffer = this.bufferOf(place);
        source.loop = true;
        const gain = context.createGain();
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(library.AMBIENCES[place].volume, now, LOOP_FADE_SECONDS / 3);
        source.connect(gain).connect(output);
        source.start();
        this.ambience = { place, source, gain };
    }

    private planFarSound() {
        clearTimeout(this.farTimer);
        this.farTimer = setTimeout(
            () => {
                const names = this.place ? this.library!.FAR_AWAY[this.place] : [];
                const name = names[Math.floor(Math.random() * names.length)];
                if (name) this.play(name, { pan: Math.random() * 2 - 1 });
                this.planFarSound();
            },
            FAR_MS.min + Math.random() * (FAR_MS.max - FAR_MS.min),
        );
    }
}

const player = new SoundPlayer();

export const playSound = (name: SoundName, options?: PlayOptions) => player.play(name, options);
export const setSoundPlace = (place: Place) => player.setPlace(place);
/** These two are for the setting of the player, see `setting.ts`. */
export const wakePlayer = () => player.wake();
export const setPlayerOn = (isOn: boolean) => player.setOn(isOn);
