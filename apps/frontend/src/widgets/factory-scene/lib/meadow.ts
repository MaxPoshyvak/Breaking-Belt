import { Container, Sprite } from 'pixi.js';
import { TextureCache } from '@/shared/lib/pixi/texture';
import type { Season } from '@/shared/lib/season';
import { isLitAt } from '@/shared/lib/season/Garlands';
import { drawPlant, placePlants, type Area, type Plant, type Wind } from './plants';
import { dressForWinter } from './winter-plants';

/** A gust goes over the yard from left to right. */
const GUST = { seconds: 5.5, width: 260 };

/** Everything that grows on the yard. The wind bends it. */
export class Meadow {
    readonly container = new Container();
    private readonly textures = new TextureCache();
    private plants: { plant: Plant; sprite: Sprite }[] = [];

    constructor(
        private readonly calm: boolean,
        private readonly season: Season | null,
    ) {}

    plant(width: number, height: number, taken: readonly Area[]) {
        for (const { sprite } of this.plants) sprite.destroy();
        const placed = placePlants(width, height, taken);
        this.plants = (this.season === 'newYear' ? dressForWinter(placed, width) : placed).map((plant) => {
            const { footX, footY } = drawPlant(plant, 0);
            const sprite = new Sprite({ texture: this.textureOf(plant, 0, true) });
            sprite.position.set(plant.x - footX, plant.y - footY);
            this.container.addChild(sprite);
            return { plant, sprite };
        });
    }

    draw(clock: number) {
        if (this.calm) return;
        for (const { plant, sprite } of this.plants) {
            const phase = (clock / 1000 / GUST.seconds - plant.x / GUST.width + plant.y / 900) * Math.PI * 2;
            const force = Math.sin(phase) + Math.sin(phase * 2.3) * 0.35;
            sprite.texture = this.textureOf(plant, force > 0.45 ? 1 : force < -0.8 ? -1 : 0, isLitAt(clock, plant.x));
        }
    }

    private textureOf({ kind, look }: Plant, wind: Wind, isLit: boolean) {
        // Only a decorated pine has lights.
        const lights = this.season === 'newYear' && kind.name === 'pine' ? ` ${isLit}` : '';
        return this.textures.get(`${kind.name} ${look} ${wind}${lights}`, () => drawPlant({ kind, look }, wind, isLit).canvas);
    }

    clear() {
        this.textures.clear();
    }
}
