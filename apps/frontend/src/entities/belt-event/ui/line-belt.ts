import { createCanvas, fill, INK, noise, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';

/** Distance between two arrows on the belt of a line. */
export const LINE_ARROW_GAP = 16;
/** The moving part, without the rails. */
export const LINE_BELT_HEIGHT = 15;
/** The same with the rails and the outline. */
export const LINE_BELT_WITH_RAILS = 23;
/** Art pixels a second, before the player has made the lines faster. */
const LINE_SPEED = 16;
export const lineSpeed = (percent: number): number => (LINE_SPEED * percent) / 100;

/** The rails of a line and what is between them, without the moving part. */
export const drawLineRails = (context: Context, x: number, y: number, width: number) => {
    fill(context, SHADOW, x, y + LINE_BELT_WITH_RAILS, width, 4);
    fill(context, INK, x, y, width, LINE_BELT_WITH_RAILS);
    fill(context, '#969286', x, y + 1, width, 3);
    fill(context, '#6f6c62', x, y + LINE_BELT_WITH_RAILS - 4, width, 3);
    for (let rivet = x + 3; rivet < x + width; rivet += 24) {
        fill(context, '#55544f', rivet, y + 2, 1, 1);
        fill(context, '#44423c', rivet, y + LINE_BELT_WITH_RAILS - 3, 1, 1);
    }
};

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
