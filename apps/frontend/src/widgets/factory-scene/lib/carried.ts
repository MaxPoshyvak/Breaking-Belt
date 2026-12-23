import type { MachinePlace } from '@my-app/types';
import { Container, Sprite, type Application, type Texture } from 'pixi.js';
import type { Highlight } from '@/shared/lib/pixi/highlight';
import { toTexture } from '@/shared/lib/pixi/texture';
import { LINE_GAP, lineY, MACHINE, type FactoryLayout } from './layout';

export interface Move {
    /** Where the machine stands now. */
    from: MachinePlace;
    /** Every single place that a machine could take, both lines of a combiner included. */
    free: readonly MachinePlace[];
}

const FLYING = 0.85;

/** The machine that the player carries, and the lights on the places that fit it. */
export class Carried {
    readonly container = new Container();
    private readonly lights: Sprite[];
    private readonly shadow: Sprite;
    private readonly machine: Sprite;
    private readonly picture: Texture;
    /** Corner of the picture in its old place. */
    private readonly corner: { x: number; y: number };

    constructor(app: Application, group: Container, private readonly move: Move, light: Texture, private readonly machineX: FactoryLayout['machineX']) {
        const { x, y } = group.getLocalBounds();
        this.corner = { x: Math.floor(x), y: Math.floor(y) };
        // One picture of everything that is on the machine: numbers, the recipe, the hopper.
        this.picture = toTexture(app.renderer.extract.canvas({ target: group, resolution: 1 }) as HTMLCanvasElement);
        this.lights = move.free.map(({ line, slot }) => {
            const sprite = new Sprite(light);
            sprite.position.set(machineX(slot), lineY(line) + MACHINE.top);
            return sprite;
        });
        this.shadow = new Sprite({ texture: this.picture, tint: 0x000000, alpha: 0.3 });
        this.machine = new Sprite(this.picture);
        this.container.addChild(...this.lights, this.shadow, this.machine);
    }

    /** `over`: the place that takes it now. `hand`: the mouse in the scene. Without both it stays where it was. */
    draw(over: MachinePlace | null, hand: { x: number; y: number } | null, clock: number, highlight: Highlight) {
        for (const light of this.lights) light.alpha = 0.8 + Math.round(Math.sin(clock / 300) * 2) / 10;
        const { from } = this.move;
        const place = over ?? (hand ? null : from);
        const x = place ? this.corner.x + this.machineX(place.slot) - this.machineX(from.slot) : Math.round(hand!.x - this.picture.width / 2);
        const y = place ? this.corner.y + (place.line - from.line) * LINE_GAP : Math.round(hand!.y - this.picture.height / 2);
        this.machine.position.set(x, y);
        this.machine.alpha = place ? 1 : FLYING;
        this.shadow.visible = !place;
        this.shadow.position.set(x + 5, y + 7);
        if (place) highlight.show(`carried ${this.picture.uid}`, [{ texture: this.picture, x, y }]);
    }

    destroy() {
        this.container.destroy({ children: true });
        this.picture.destroy(true);
    }
}
