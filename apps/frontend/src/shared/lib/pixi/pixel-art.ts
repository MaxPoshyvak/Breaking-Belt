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

/** Planks with nails. `isTall`: the planks go across a vertical belt. */
export const drawPlanks = (context: Context, x: number, y: number, width: number, height: number, plank: number) => {
    const random = createRandom(x * 13 + y * 7 + 5);
    const colors = ['#8b6240', '#83593a', '#916846', '#7c5436'];
    fill(context, INK, x, y, width, height);
    for (let top = y + 1; top < y + height - 1; top += plank) {
        const rows = Math.min(plank - 1, y + height - 1 - top);
        for (let left = x + 1 - Math.floor(random() * 50); left < x + width - 1; ) {
            const length = 46 + Math.floor(random() * 40);
            const from = Math.max(left, x + 1);
            const to = Math.min(left + length - 1, x + width - 1);
            left += length;
            if (to <= from) continue;
            fill(context, colors[Math.floor(random() * colors.length)]!, from, top, to - from, rows);
            fill(context, 'rgb(255 214 160 / 0.16)', from, top, to - from, 1);
            fill(context, 'rgb(40 20 8 / 0.22)', from + 6, top + Math.floor(rows / 2), Math.max(0, Math.min(18, to - from - 12)), 1);
            fill(context, '#4a3020', from + 1, top + 1, 1, 1);
            fill(context, '#4a3020', to - 2, top + 1, 1, 1);
        }
        fill(context, '#5a3c26', x + 1, top + rows, width - 2, 1);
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

/** The font of the signs. At this size one of its pixels is exactly one art pixel. */
export const LABEL = { size: 10, /** Rows above the line that the letters stand on. */ baseline: 11, /** With the tail of `р`. */ height: 12 };

/** Text for a sign, `LABEL.height` pixels high. */
export const drawText = (text: string, fontFamily: string, color: string = CREAM): HTMLCanvasElement => {
    const font = `${LABEL.size}px ${fontFamily}`;
    const probe = createCanvas(1, 1).context;
    probe.font = font;
    // Digits are twice as thick, one by one, so that prices are seen first. Thick letters would run together.
    let width = 0;
    const parts = (text.match(/[\d$%]|[^\d$%]+/g) ?? []).map((part) => {
        const isBold = /[\d$%]/.test(part);
        const x = width;
        width += Math.ceil(probe.measureText(part).width) + (isBold ? 1 : 0);
        return { part, x, isBold };
    });
    const { canvas, context } = createCanvas(Math.max(1, width), LABEL.height);
    context.font = font;
    context.fillStyle = color;
    context.textBaseline = 'alphabetic';
    for (const { part, x, isBold } of parts) {
        context.fillText(part, x, LABEL.baseline);
        if (isBold) context.fillText(part, x + 1, LABEL.baseline);
    }
    // The browser smooths letters. Keep only full pixels, so they stay as sharp as the sprites.
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i]! > 127 ? 255 : 0;
    context.putImageData(pixels, 0, 0);
    return canvas;
};

/** Numbers on a dark screen, small enough for the side of a machine. */
export const drawCounter = (text: string, fontFamily: string): HTMLCanvasElement => {
    const label = drawText(text, fontFamily, YELLOW);
    const { canvas, context } = createCanvas(label.width + 5, LABEL.height + 2);
    plate(context, '#242422', 0, 0, canvas.width, canvas.height);
    context.drawImage(label, 3, 0);
    return canvas;
};

/** The text as it is, or cut with an ellipsis so that it is not wider than `most`. */
export const drawShort = (text: string, fontFamily: string, most: number, color?: string): HTMLCanvasElement => {
    let label = drawText(text, fontFamily, color);
    for (let kept = [...text].slice(0, -1); label.width > most && kept.length > 0; kept.pop()) {
        label = drawText(`${kept.join('').trimEnd()}…`, fontFamily, color);
    }
    return label;
};

export const SIGN_HEIGHT = LABEL.height + 4;

interface SignOptions {
    /** Yellow text at the right end. */
    value?: string;
    /** The sign is at least this wide. It grows when the text needs more. */
    minWidth?: number;
    /** The text is cut when the sign would be wider. */
    maxWidth?: number;
    height?: number;
    color?: string;
}

/** The empty steel plate of a sign. */
export const drawSignPlate = (context: Context, color: string, width: number, height: number) => {
    plate(context, color, 0, 0, width, height);
    fill(context, 'rgb(255 255 255 / 0.15)', 1, 1, width - 2, 1);
    fill(context, 'rgb(0 0 0 / 0.25)', 1, height - 2, width - 2, 1);
};

/** A steel sign. Its width follows the text, because Ukrainian is often longer. */
export const drawSign = (
    text: string,
    fontFamily: string,
    { value = '', minWidth = 0, maxWidth = Infinity, height = SIGN_HEIGHT, color = '#31312f' }: SignOptions = {},
): HTMLCanvasElement => {
    const number = value ? drawText(value, fontFamily, YELLOW) : null;
    const around = (number ? number.width + 6 : 0) + 11;
    const label = drawShort(text, fontFamily, maxWidth - around);
    const width = Math.max(minWidth, label.width + around);
    const { canvas, context } = createCanvas(width, height);
    drawSignPlate(context, color, width, height);
    const top = Math.floor((height - LABEL.height) / 2);
    context.drawImage(label, 6, top);
    if (number) context.drawImage(number, width - 5 - number.width, top);
    return canvas;
};
