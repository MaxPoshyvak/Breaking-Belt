import { Texture } from 'pixi.js';

export const toTexture = (canvas: HTMLCanvasElement): Texture => {
    const texture = Texture.from(canvas, true);
    texture.source.scaleMode = 'nearest';
    return texture;
};

/** Textures made from text. The same text is drawn once. */
export class TextureCache {
    private readonly textures = new Map<string, Texture>();

    get(key: string, draw: () => HTMLCanvasElement): Texture {
        let texture = this.textures.get(key);
        if (!texture) this.textures.set(key, (texture = toTexture(draw())));
        return texture;
    }

    clear() {
        for (const texture of this.textures.values()) texture.destroy(true);
        this.textures.clear();
    }
}
