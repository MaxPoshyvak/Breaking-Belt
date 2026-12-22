import { createCanvas, fill, noise } from '@/shared/lib/pixi/pixel-art';

/** Distance between two arrows on the belt of a line. */
export const LINE_ARROW_GAP = 16;
/** The moving part, without the rails. */
export const LINE_BELT_HEIGHT = 15;
/** Art pixels a second. */
export const LINE_SPEED = 16;

/** One repeating piece of the belt of a line. */
export const drawLineBeltTile = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(LINE_ARROW_GAP, LINE_BELT_HEIGHT);
    noise(context, ['#383737', '#3b3a3a', '#363535', '#333232'], 0, 0, canvas.width, canvas.height, 23);
    for (let x = 0; x < canvas.width; x += 4) {
        fill(context, '#2f2e2e', x, 0, 1, canvas.height);
        fill(context, '#413f3e', x + 1, 0, 1, canvas.height);
    }
    fill(context, 'rgb(0 0 0 / 0.3)', 0, 0, canvas.width, 2);
    for (let i = 0; i < 5; i++) {
        fill(context, '#a98335', 5 + i, 3 + i, 2, 1);
        fill(context, '#a98335', 5 + i, 11 - i, 2, 1);
    }
    return canvas;
};
