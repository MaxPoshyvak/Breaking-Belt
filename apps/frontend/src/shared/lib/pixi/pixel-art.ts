export type Palette = Record<string, string>;

export const createCanvas = (width: number, height: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser has no canvas');
    return { canvas, context };
};

/** Draws a sprite written as rows of characters, one character per pixel. A dot is transparent. */
export const drawRows = (rows: readonly string[], palette: Palette): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(rows[0]?.length ?? 1, rows.length);
    rows.forEach((row, y) => {
        [...row].forEach((key, x) => {
            const color = palette[key];
            if (!color) return;
            context.fillStyle = color;
            context.fillRect(x, y, 1, 1);
        });
    });
    return canvas;
};

/** Repeatable random numbers from 0 to 1, so the ground looks the same after every resize. */
export const createRandom = (seed: number) => () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
};
