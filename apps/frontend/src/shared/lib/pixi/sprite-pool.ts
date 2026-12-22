import { Sprite, type Container, type Texture } from 'pixi.js';

/** Reuses sprites, so a moving belt creates no garbage. Call `begin`, then `next` per sprite, then `end`. */
export class SpritePool {
    private readonly sprites: Sprite[] = [];
    private used = 0;

    constructor(private readonly parent: Container) {}

    begin() {
        this.used = 0;
    }

    next(texture: Texture): Sprite {
        let sprite = this.sprites[this.used];
        if (!sprite) {
            sprite = new Sprite();
            this.sprites.push(sprite);
            this.parent.addChild(sprite);
        }
        this.used += 1;
        sprite.texture = texture;
        sprite.visible = true;
        return sprite;
    }

    end() {
        for (let i = this.used; i < this.sprites.length; i++) this.sprites[i]!.visible = false;
    }
}
