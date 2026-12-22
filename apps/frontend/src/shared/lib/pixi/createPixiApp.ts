import { Application, TextureSource } from 'pixi.js';
import type { Viewport } from './viewport';

/** An empty pixel-art scene inside `host`. The caller destroys it. */
export const createPixiApp = async (host: HTMLElement, { width, height }: Viewport): Promise<Application> => {
    TextureSource.defaultOptions.scaleMode = 'nearest';
    const app = new Application();
    await app.init({
        width,
        height,
        resolution: 1,
        antialias: false,
        roundPixels: true,
        backgroundColor: '#557d37',
        preference: 'webgl',
    });
    app.canvas.setAttribute('aria-hidden', 'true');
    app.canvas.style.display = 'block';
    app.canvas.style.imageRendering = 'pixelated';
    host.append(app.canvas);
    return app;
};

export const resizePixiApp = (app: Application, { width, height, unit }: Viewport) => {
    app.renderer.resize(width, height);
    app.canvas.style.width = `${width * unit}px`;
    app.canvas.style.height = `${height * unit}px`;
};
