/** The players of the game share one way out, so all they play sounds like one place. */
type User = 'sounds' | 'music';

/** The end of a sound is still heard this long after its player stops. */
const FADE_MS = 400;

class Speakers {
    private context: AudioContext | null = null;
    private input: GainNode | null = null;
    private readonly users = new Set<User>();

    /** Call it inside a click, before anything is awaited: Safari allows sound only there. */
    open(user: User): { context: AudioContext; input: GainNode } {
        this.users.add(user);
        if (!this.context || !this.input) {
            this.context = new AudioContext();
            this.input = this.connectInput(this.context);
            document.addEventListener('visibilitychange', this.onVisibility);
        }
        if (!document.hidden) void this.context.resume();
        return { context: this.context, input: this.input };
    }

    /** When nobody plays, the sound card can rest. */
    close(user: User) {
        this.users.delete(user);
        setTimeout(() => {
            if (this.users.size === 0) void this.context?.suspend();
        }, FADE_MS);
    }

    /** Call it from a click or a key: the browser may have been waiting for one. */
    wake() {
        if (this.users.size > 0 && this.context?.state === 'suspended' && !document.hidden) void this.context.resume();
    }

    private readonly onVisibility = () => {
        if (document.hidden) void this.context?.suspend();
        else if (this.users.size > 0) void this.context?.resume();
    };

    /** Everything goes through a small room and a limiter, so the sounds belong to one place and are never sharp. */
    private connectInput(context: AudioContext): GainNode {
        const input = context.createGain();
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -14;
        limiter.ratio.value = 6;
        const room = context.createConvolver();
        room.buffer = this.makeRoom(context);
        const wet = context.createGain();
        wet.gain.value = 0.22;
        input.connect(limiter);
        input.connect(room).connect(wet).connect(limiter);
        limiter.connect(context.destination);
        return input;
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
}

export const speakers = new Speakers();
