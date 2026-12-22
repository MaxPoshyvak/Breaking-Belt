import { createRandom } from '@/shared/lib/random';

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

export type Context = CanvasRenderingContext2D;

export const INK = '#1a1918';
export const SHADOW = 'rgb(26 25 24 / 0.3)';
export const CREAM = '#ece4d0';
export const YELLOW = '#ffcc57';

export const fill = (context: Context, color: string, x: number, y: number, width: number, height: number) => {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
};

/** A filled part with the outline around it. The size includes the outline. */
export const plate = (context: Context, color: string, x: number, y: number, width: number, height: number) => {
    fill(context, INK, x, y, width, height);
    fill(context, color, x + 1, y + 1, width - 2, height - 2);
};

/** A round part without smooth edges. */
export const disc = (context: Context, color: string, x: number, y: number, radius: number) => {
    for (let row = -radius; row <= radius; row++) {
        const half = Math.floor(Math.sqrt((radius + 0.4) ** 2 - row * row));
        fill(context, color, x - half, y + row, half * 2 + 1, 1);
    }
};

/** Fine noise of four close shades. The first one is the main color. */
export const noise = (
    context: Context,
    colors: readonly string[],
    x: number,
    y: number,
    width: number,
    height: number,
    seed: number,
) => {
    const random = createRandom(seed);
    fill(context, colors[0]!, x, y, width, height);
    for (let row = y; row < y + height; row++) {
        for (let column = x; column < x + width; column++) {
            const value = random();
            if (value < 0.5) continue;
            fill(context, colors[value < 0.72 ? 1 : value < 0.94 ? 2 : 3]!, column, row, 1, 1);
        }
    }
};

/** A soft spot of another shade. Its edge is broken into single pixels instead of a blur. */
export const drawPatch = (
    context: Context,
    color: string,
    x: number,
    y: number,
    half: number,
    random: () => number,
) => {
    const tall = half * 0.55;
    for (let row = -Math.ceil(tall); row <= tall; row++) {
        for (let column = -half; column <= half; column++) {
            const far = (column / half) ** 2 + (row / tall) ** 2;
            if (far < 1 && random() > far * far) fill(context, color, x + column, y + row, 1, 1);
        }
    }
};

/** A line of one pixel around everything that is drawn. The picture grows by one pixel on each side. */
export const withOutline = (source: HTMLCanvasElement, color: string = INK): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(source.width + 2, source.height + 2);
    for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]] as const) context.drawImage(source, x, y);
    context.globalCompositeOperation = 'source-in';
    fill(context, color, 0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'source-over';
    context.drawImage(source, 1, 1);
    return canvas;
};

/** Moves the top of a picture sideways while its foot stays, like a tree in the wind. */
export const lean = (source: HTMLCanvasElement, pixels: number): HTMLCanvasElement => {
    const { width, height } = source;
    const { canvas, context } = createCanvas(width, height);
    for (let y = 0; y < height; y++) {
        const shift = Math.round(pixels * (1 - y / height) ** 1.5);
        context.drawImage(source, 0, y, width, 1, shift, y, width, 1);
    }
    return canvas;
};

/** Size at which one pixel of the Tiny5 font is exactly one art pixel. */
const LABEL_FONT_PX = 8;

/** Text in the Tiny5 font, 10 pixels high with the baseline at 8. */
export const drawText = (text: string, fontFamily: string, color: string = CREAM): HTMLCanvasElement => {
    const font = `${LABEL_FONT_PX}px ${fontFamily}`;
    const probe = createCanvas(1, 1).context;
    probe.font = font;
    const { canvas, context } = createCanvas(Math.max(1, Math.ceil(probe.measureText(text).width)), 11);
    context.font = font;
    context.fillStyle = color;
    context.textBaseline = 'alphabetic';
    context.fillText(text, 0, 8);
    // The browser smooths letters. Keep only full pixels, so they stay as sharp as the sprites.
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i]! > 127 ? 255 : 0;
    context.putImageData(pixels, 0, 0);
    return canvas;
};

interface SignOptions {
    /** Yellow text at the right end. */
    value?: string;
    /** The sign is at least this wide. It grows when the text needs more. */
    minWidth?: number;
    height?: number;
    color?: string;
}

/** A steel sign. Its width follows the text, because Ukrainian is often longer. */
export const drawSign = (
    text: string,
    fontFamily: string,
    { value = '', minWidth = 0, height = 15, color = '#31312f' }: SignOptions = {},
): HTMLCanvasElement => {
    const label = drawText(text, fontFamily);
    const number = value ? drawText(value, fontFamily, YELLOW) : null;
    const width = Math.max(minWidth, label.width + (number ? number.width + 6 : 0) + 11);
    const { canvas, context } = createCanvas(width, height);
    plate(context, color, 0, 0, width, height);
    fill(context, 'rgb(255 255 255 / 0.15)', 1, 1, width - 2, 1);
    fill(context, 'rgb(0 0 0 / 0.25)', 1, height - 2, width - 2, 1);
    const top = Math.floor((height - 11) / 2);
    context.drawImage(label, 6, top);
    if (number) context.drawImage(number, width - 5 - number.width, top);
    return canvas;
};
