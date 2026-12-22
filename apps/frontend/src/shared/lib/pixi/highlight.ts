import { Sprite, type Container, type Texture } from 'pixi.js';
import { createCanvas, YELLOW } from './pixel-art';
import { TextureCache } from './texture';

/** A piece of a thing. A thing can have several, for example an arm and its base. */
export interface Part {
    texture: Texture;
    x: number;
    y: number;
}

/** A line of one pixel around the outer edge of the parts. Holes inside stay empty. */
const drawRing = (parts: readonly Part[], left: number, top: number, width: number, height: number) => {
    const { canvas, context } = createCanvas(width, height);
    for (const { texture, x, y } of parts) context.drawImage(texture.source.resource as HTMLCanvasElement, x - left, y - top);
    const image = context.getImageData(0, 0, width, height);
    // Shadows are half transparent and do not count, also where several of them overlap.
    const isSolid = (index: number) => image.data[index * 4 + 3]! > 200;
    const outside = new Uint8Array(width * height);
    const queue = [0];
    outside[0] = 1;
    context.clearRect(0, 0, width, height);
    context.fillStyle = YELLOW;
    for (let index = queue.pop(); index !== undefined; index = queue.pop()) {
        const x = index % width;
        const y = Math.floor(index / width);
        let isEdge = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
            const next = index + dx + dy * width;
            if (isSolid(next)) isEdge = true;
            else if (!outside[next]) {
                outside[next] = 1;
                queue.push(next);
            }
        }
        if (isEdge) context.fillRect(x, y, 1, 1);
    }
    return canvas;
};

/** Shows what is under the mouse or in focus: a yellow line that follows the shape. */
export class Highlight {
    private readonly sprite = new Sprite();
    private readonly rings = new TextureCache();

    constructor(parent: Container) {
        this.sprite.visible = false;
        parent.addChild(this.sprite);
    }

    /** The same `key` means the same picture, wherever it stands. */
    show(key: string, parts: readonly Part[]) {
        const left = Math.min(...parts.map(({ x }) => x)) - 1;
        const top = Math.min(...parts.map(({ y }) => y)) - 1;
        const right = Math.max(...parts.map(({ x, texture }) => x + texture.width)) + 1;
        const bottom = Math.max(...parts.map(({ y, texture }) => y + texture.height)) + 1;
        this.sprite.texture = this.rings.get(key, () => drawRing(parts, left, top, right - left, bottom - top));
        this.sprite.position.set(left, top);
        this.sprite.visible = true;
    }

    hide() {
        this.sprite.visible = false;
    }

    clear() {
        this.rings.clear();
    }
}
