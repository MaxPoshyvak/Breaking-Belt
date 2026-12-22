import { Container, TilingSprite, type Texture } from 'pixi.js';
import { toTexture } from '@/shared/lib/pixi/texture';
import { drawGarland, GARLAND } from './winter-art';

const BLINK_MS = 900;
/** Two pictures take turns. Each place has its own beat, so the lights do not flash all at once. */
export const isLitAt = (clock: number, place: number): boolean => Math.floor(clock / BLINK_MS + place * 0.37) % 2 === 0;

/** Strings of small lights that blink slowly. */
export class Garlands {
    readonly container = new Container();
    private readonly textures: readonly [Texture, Texture] = [toTexture(drawGarland(false)), toTexture(drawGarland(true))];
    private garlands: TilingSprite[] = [];

    constructor(private readonly calm: boolean) {}

    hang(places: readonly { x: number; y: number; width: number }[]) {
        for (const garland of this.garlands) garland.destroy();
        this.garlands = places.map(({ x, y, width }) => {
            const garland = new TilingSprite({ texture: this.textures[1], width, height: GARLAND.height });
            garland.position.set(x, y);
            this.container.addChild(garland);
            return garland;
        });
    }

    draw(clock: number) {
        if (this.calm) return;
        this.garlands.forEach((garland, index) => {
            garland.texture = this.textures[isLitAt(clock, index) ? 1 : 0];
        });
    }

    destroy() {
        for (const texture of this.textures) texture.destroy(true);
    }
}
