import { createCanvas, fill } from '@/shared/lib/pixi/pixel-art';

/** Distance between two arrows on the belt of a line. */
export const LINE_ARROW_GAP = 16;
/** The moving part, without the rails. */
export const LINE_BELT_HEIGHT = 15;
/** Art pixels a second. */
export const LINE_SPEED = 16;

/** One repeating piece of the belt of a line. */
export const drawLineBeltTile = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(LINE_ARROW_GAP, LINE_BELT_HEIGHT);
    fill(context, '#383737', 0, 0, canvas.width, canvas.height);
    for (let x = 0; x < canvas.width; x += 4) fill(context, '#333232', x, 0, 1, canvas.height);
    for (let i = 0; i < 5; i++) {
        fill(context, '#a98335', 5 + i, 3 + i, 2, 1);
        fill(context, '#a98335', 5 + i, 11 - i, 2, 1);
    }
    return canvas;
};
