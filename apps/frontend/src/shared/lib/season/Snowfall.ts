import { Container, Sprite, type Texture } from 'pixi.js';
import { toTexture } from '@/shared/lib/pixi/texture';
import { createRandom } from '@/shared/lib/random';
import { drawFlakes } from './winter-art';

interface Flake {
    sprite: Sprite;
    /** Where it starts, as shares of the area. */
    x: number;
    y: number;
    /** Art pixels a second. */
    speed: number;
    phase: number;
}

/** One flake for this many art pixels. */
const ROOM = 1_900;
/** Most flakes are far away: small and slow. */
const SIZES = [0, 0, 0, 1, 1, 2] as const;
const WIND = 5;
const EDGE = 3;

/** Falling snow over a part of the scene. The place of a flake follows from the clock, so nothing is kept between frames. */
export class Snowfall {
    readonly container = new Container();
    private readonly textures: Texture[] = drawFlakes().map(toTexture);
    private flakes: Flake[] = [];
    private left = 0;
    private width = 1;
    private height = 1;

    resize(left: number, width: number, height: number) {
        if (left === this.left && width === this.width && height === this.height) return;
        this.left = left;
        this.width = Math.max(1, width);
        this.height = height;
        for (const { sprite } of this.flakes) sprite.destroy();
        const random = createRandom(2027);
        this.flakes = Array.from({ length: Math.round((this.width * height) / ROOM) }, (_, index) => {
            const size = SIZES[index % SIZES.length]!;
            const sprite = new Sprite(this.textures[size]);
            this.container.addChild(sprite);
            return { sprite, x: random(), y: random(), speed: 9 + size * 6 + random() * 5, phase: random() * Math.PI * 2 };
        });
    }

    /** `scroll`: the snow belongs to the yard, so it moves together with it. */
    draw(clock: number, scroll = 0) {
        const seconds = clock / 1000;
        const wide = this.width;
        const tall = this.height + EDGE * 2;
        for (const { sprite, x, y, speed, phase } of this.flakes) {
            const across = x * wide + seconds * WIND + Math.sin(seconds * 0.7 + phase) * 6;
            const down = y * tall + seconds * speed - scroll;
            sprite.position.set(
                this.left + Math.floor(((across % wide) + wide) % wide),
                Math.floor(((down % tall) + tall) % tall) - EDGE,
            );
        }
    }

    destroy() {
        for (const texture of this.textures) texture.destroy(true);
    }
}
