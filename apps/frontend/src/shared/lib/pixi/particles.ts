import type { Container, Texture } from 'pixi.js';
import { createCanvas, disc, fill } from './pixel-art';
import { SpritePool } from './sprite-pool';
import { toTexture } from './texture';

interface Particle {
    /** Shown one after another during its life. */
    frames: readonly Texture[];
    tint?: number;
    alpha?: number;
    x: number;
    y: number;
    /** Art pixels a second. */
    dx?: number;
    dy?: number;
    /** How fast it is pulled down. Negative: goes up faster and faster. */
    gravity?: number;
    /** Seconds. */
    life: number;
    /** Seconds before it appears. */
    delay?: number;
    /** It lands here and stays until its life is over. */
    floor?: number;
}

/** Sparks, smoke, dust and coins. A particle is a few numbers, and its sprite is used again. */
export class Particles {
    private readonly pool: SpritePool;
    private readonly alive: (Required<Omit<Particle, 'delay'>> & { age: number })[] = [];

    constructor(parent: Container) {
        this.pool = new SpritePool(parent);
    }

    emit({ delay = 0, ...particle }: Particle) {
        this.alive.push({ tint: 0xffffff, alpha: 1, dx: 0, dy: 0, gravity: 0, floor: Infinity, ...particle, age: -delay });
    }

    draw(seconds: number) {
        this.pool.begin();
        for (let i = this.alive.length - 1; i >= 0; i--) {
            const one = this.alive[i]!;
            one.age += seconds;
            if (one.age >= one.life) {
                this.alive.splice(i, 1);
                continue;
            }
            if (one.age < 0) continue;
            one.dy += one.gravity * seconds;
            one.x += one.dx * seconds;
            one.y += one.dy * seconds;
            if (one.y > one.floor) {
                one.y = one.floor;
                one.dy *= -0.4;
                one.dx *= 0.5;
            }
            const texture = one.frames[Math.floor((one.age / one.life) * one.frames.length)]!;
            const sprite = this.pool.next(texture);
            sprite.position.set(Math.round(one.x - texture.width / 2), Math.round(one.y - texture.height / 2));
            sprite.tint = one.tint;
            sprite.alpha = one.alpha;
        }
        this.pool.end();
    }
}

const square = (size: number) => {
    const { canvas, context } = createCanvas(size, size);
    fill(context, '#ffffff', 0, 0, size, size);
    return canvas;
};

const puff = (radius: number) => {
    const size = radius * 2 + 1;
    const { canvas, context } = createCanvas(size, size);
    disc(context, '#c9c4b8', radius, radius, radius);
    disc(context, '#ffffff', radius - 1, radius - 1, Math.max(0, radius - 1));
    return canvas;
};

const star = (arm: number) => {
    const size = arm * 2 + 1;
    const { canvas, context } = createCanvas(size, size);
    fill(context, '#ffe7a0', arm, 0, 1, size);
    fill(context, '#ffe7a0', 0, arm, size, 1);
    fill(context, '#ffffff', arm, arm, 1, 1);
    return canvas;
};

/** A coin that turns. */
const coin = (half: number) => {
    const { canvas, context } = createCanvas(7, 7);
    for (let row = 0; row < 7; row++) {
        const width = Math.min(half, [1, 2, 3, 3, 3, 2, 1][row]!);
        fill(context, '#6b4a12', 3 - width, row, width * 2 + 1, 1);
        if (row > 0 && row < 6 && width > 0) fill(context, '#ffcc57', 4 - width, row, width * 2 - 1, 1);
    }
    if (half > 1) fill(context, '#fff0b8', 2, 2, 1, 2);
    return canvas;
};

/** Pictures for particles, white where a tint gives them their color. */
export const createParticleTextures = () => {
    const small = (canvases: HTMLCanvasElement[]) => canvases.map(toTexture);
    return {
        dot: small([square(1)]),
        spark: small([square(2), square(1)]),
        smoke: small([puff(1), puff(2), puff(3), puff(3), puff(2), puff(1)]),
        dust: small([puff(1), puff(2), puff(1)]),
        twinkle: small([star(1), star(2), star(3), star(2), star(1)]),
        coin: small([coin(3), coin(2), coin(0), coin(2), coin(3), coin(2), coin(0), coin(2), coin(3)]),
    };
};
export type ParticleTextures = ReturnType<typeof createParticleTextures>;
