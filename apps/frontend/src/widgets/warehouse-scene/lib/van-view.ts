import { Container, Sprite, type Texture } from 'pixi.js';
import type { Part } from '@/shared/lib/pixi/highlight';
import { toTexture } from '@/shared/lib/pixi/texture';
import { drawVan, drawVanWheels, VAN_WHEELS } from './furniture';

/** Art pixels a second. */
const TOP_SPEED = 230;
const PUSH = 170;
/** It slows down over this way when it comes. */
const BRAKING_WAY = 90;
const SLOWEST = 14;

interface Events {
    onLeave: () => void;
    onArrive: () => void;
}

/** The second truck. It is here while there are orders, and drives away with each one that is delivered. */
export class VanView {
    readonly container = new Container();
    private readonly body: Sprite;
    private readonly wheels: Sprite[];
    private readonly textures: { body: Texture; wheels: Texture[] };
    /** How far to the right of its place it is. */
    private away: number;
    private speed = 0;
    private isLeaving = false;
    y = 0;

    constructor(
        private isWanted: boolean,
        private readonly calm: boolean,
        private readonly events: Events,
        private readonly x: number,
    ) {
        this.textures = { body: toTexture(drawVan()), wheels: drawVanWheels().map(toTexture) };
        this.body = new Sprite(this.textures.body);
        this.wheels = VAN_WHEELS.map(({ x, y }) => {
            const wheel = new Sprite(this.textures.wheels[0]);
            wheel.position.set(x - 7, y - 7);
            return wheel;
        });
        this.container.addChild(this.body, ...this.wheels);
        this.away = isWanted ? 0 : Infinity;
    }

    setWanted(isWanted: boolean) {
        this.isWanted = isWanted;
    }

    /** Takes an order away. If there are more orders, it comes back at once. */
    leave() {
        // The last order is gone from the list a moment earlier, and then it has already moved a little.
        if (this.calm || this.isLeaving || this.away > 20) return;
        this.isLeaving = true;
        this.events.onLeave();
    }

    get isParked() {
        return this.away === 0 && !this.isLeaving;
    }

    get parts(): Part[] {
        return [
            { texture: this.body.texture, x: this.x, y: this.y },
            ...this.wheels.map(({ texture, x, y }) => ({ texture, x: this.x + x, y: this.y + y })),
        ];
    }

    draw(seconds: number, clock: number, sceneWidth: number) {
        const farthest = sceneWidth - this.x + 8;
        if (this.calm) this.away = this.isWanted ? 0 : Infinity;
        else if (this.isLeaving || (!this.isWanted && this.away < farthest)) this.driveOff(seconds, farthest);
        else if (this.isWanted && this.away > 0) this.comeBack(seconds, farthest);
        const isMoving = this.away > 0 && this.away < farthest;
        this.container.visible = this.away < farthest;
        if (!this.container.visible) return;
        this.container.position.set(this.x + Math.round(this.away), this.y);
        this.body.y = isMoving ? -(Math.floor(clock / 80) % 2) : 0;
        for (const wheel of this.wheels) wheel.texture = this.textures.wheels[Math.floor(this.away / 3) % 2]!;
    }

    private driveOff(seconds: number, farthest: number) {
        this.speed = Math.min(TOP_SPEED, this.speed + PUSH * seconds);
        this.away += this.speed * seconds;
        if (this.away < farthest) return;
        this.away = Infinity;
        this.isLeaving = false;
        this.speed = 0;
    }

    private comeBack(seconds: number, farthest: number) {
        if (this.away >= farthest) {
            this.away = farthest - 1;
            this.events.onArrive();
        }
        const speed = Math.max(SLOWEST, TOP_SPEED * Math.min(1, this.away / BRAKING_WAY));
        this.away = Math.max(0, this.away - speed * seconds);
    }

    destroy() {
        for (const texture of [this.textures.body, ...this.textures.wheels]) texture.destroy(true);
    }
}
