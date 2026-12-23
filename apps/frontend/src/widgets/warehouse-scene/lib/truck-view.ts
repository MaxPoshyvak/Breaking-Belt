import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { Part } from '@/shared/lib/pixi/highlight';
import { toTexture } from '@/shared/lib/pixi/texture';
import { drawShutter, drawTruck, drawWheels, SHUTTER, WHEELS } from './furniture';

/** Art pixels a second. */
const TOP_SPEED = 270;
const PUSH = 150;
const BRAKES = 115;
const DOOR_SPEED = 120;
/** Small steps right before it stops, so it does stop. */
const CRAWL = 8;

interface Events {
    onLeave: () => void;
    onArrive: () => void;
    /** Its engine is working: smoke comes out here. */
    onSmoke: (x: number, y: number) => void;
}

/** The truck: it closes the door, speeds up and drives away, and later comes back and brakes. */
export class TruckView {
    /** Under the boxes. */
    readonly back = new Container();
    /** Above the boxes: the door. */
    readonly front = new Container();
    private readonly textures: { body: Texture; wheels: Texture[]; shutter: Texture };
    private readonly body: Sprite;
    private readonly wheels: Sprite[];
    private readonly shutter: Sprite;
    /** How far it is from its place. */
    private away: number;
    /** How much of the door is down, from 0 to the height of the trailer. */
    private closed: number;
    private speed = 0;
    private smokeIn = 0;
    private isLeaving = false;
    /** The engine shakes the truck a little. */
    shake = 0;

    constructor(
        private isHere: boolean,
        private readonly calm: boolean,
        private readonly events: Events,
        private readonly place: { x: number; y: number },
    ) {
        this.textures = { body: toTexture(drawTruck()), wheels: drawWheels().map(toTexture), shutter: toTexture(drawShutter()) };
        this.body = new Sprite(this.textures.body);
        this.wheels = WHEELS.map(({ x, y }) => {
            const wheel = new Sprite(this.textures.wheels[0]);
            wheel.position.set(x - 11, y - 11);
            return wheel;
        });
        this.back.addChild(this.body, ...this.wheels);
        this.shutter = new Sprite(this.textures.shutter);
        this.shutter.x = SHUTTER.x;
        const opening = new Graphics().rect(SHUTTER.x, SHUTTER.y, this.shutter.width, SHUTTER.height).fill(0xffffff);
        this.front.addChild(this.shutter, opening);
        this.front.mask = opening;
        this.away = isHere ? 0 : Infinity;
        this.closed = isHere ? 0 : SHUTTER.height;
    }

    /** Puts something on the truck. It rides and shakes together with it. */
    putOn(texture: Texture, x: number, y: number) {
        const sprite = new Sprite(texture);
        sprite.position.set(x, y);
        this.body.addChild(sprite);
    }

    /** Stands at its place, so it can be loaded. */
    get isParked() {
        return this.isHere && this.away === 0;
    }

    /** How far to the right of its place it is drawn. */
    get shift() {
        return Math.round(this.away);
    }

    get isVisible() {
        return this.back.visible;
    }

    setHere(isHere: boolean) {
        this.isHere = isHere;
    }

    /** Its shape without the shadow of the door, for the highlight. */
    get parts(): Part[] {
        return [
            { texture: this.body.texture, x: this.place.x, y: this.place.y },
            ...this.wheels.map(({ texture, x, y }) => ({ texture, x: this.place.x + x, y: this.place.y + y })),
        ];
    }

    draw(seconds: number, clock: number, sceneWidth: number) {
        const farthest = sceneWidth - this.place.x + 16;
        const isWorking = this.isHere ? this.arrive(seconds, farthest) : this.leave(seconds, farthest);
        this.back.visible = this.front.visible = this.away < farthest;
        this.shake = isWorking && !this.calm ? Math.floor(clock / 80) % 2 : 0;
        const x = this.place.x + (Number.isFinite(this.away) ? this.shift : farthest);
        this.back.position.set(x, this.place.y);
        this.front.position.set(x, this.place.y);
        this.body.y = -this.shake;
        this.shutter.y = SHUTTER.y - SHUTTER.height + Math.round(this.closed) - this.shake;
        const turn = Number.isFinite(this.away) ? Math.floor(this.away / 3) % 4 : 0;
        for (const wheel of this.wheels) wheel.texture = this.textures.wheels[turn]!;
        this.smokeIn -= seconds;
        if (isWorking && this.back.visible && !this.calm && this.smokeIn <= 0) {
            this.smokeIn = 0.11;
            this.events.onSmoke(x + 141, this.place.y + 6);
        }
    }

    /** True while the engine works. */
    private leave(seconds: number, farthest: number): boolean {
        if (this.away >= farthest) {
            this.away = Infinity;
            this.closed = SHUTTER.height;
            this.isLeaving = false;
            return false;
        }
        if (this.calm) {
            this.away = Infinity;
            return false;
        }
        if (!this.isLeaving) {
            this.isLeaving = true;
            this.speed = 0;
            this.events.onLeave();
        }
        if (this.closed < SHUTTER.height) this.closed = Math.min(SHUTTER.height, this.closed + DOOR_SPEED * seconds);
        else {
            this.speed = Math.min(TOP_SPEED, this.speed + PUSH * seconds);
            this.away += this.speed * seconds;
        }
        return true;
    }

    private arrive(seconds: number, farthest: number): boolean {
        this.isLeaving = false;
        if (this.calm) this.away = this.closed = 0;
        if (this.away > 0) {
            if (this.away > farthest) {
                this.away = farthest;
                this.events.onArrive();
            }
            // As fast as the brakes allow for the rest of the way.
            const speed = Math.min(TOP_SPEED, Math.sqrt(2 * BRAKES * this.away) + CRAWL);
            this.away = Math.max(0, this.away - speed * seconds);
            return true;
        }
        this.closed = Math.max(0, this.closed - DOOR_SPEED * seconds);
        return false;
    }

    destroy() {
        const { body, wheels, shutter } = this.textures;
        for (const texture of [body, ...wheels, shutter]) texture.destroy(true);
    }
}
