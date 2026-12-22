import { createCanvas, disc, fill, INK, plate, withOutline, type Context } from '@/shared/lib/pixi/pixel-art';
import { drawPineShape } from '@/shared/lib/pixi/pine';
import { createRandom } from '@/shared/lib/random';

export const SNOW = { light: '#f4f8fc', main: '#dbe6f1', dark: '#b4c7db' } as const;
export const SNOW_SHADE = 'rgb(52 78 116 / 0.36)';

/** On and off. The bulbs that are off stay visible. */
const BULBS = [
    ['#ff5a48', '#8c2f2a'],
    ['#ffd75e', '#94701f'],
    ['#5cc8ff', '#28638c'],
    ['#7be06a', '#33702f'],
    ['#ff8ad0', '#8a3f6c'],
] as const;

/** Lights take turns: every second one shines. */
const drawBulb = (context: Context, x: number, y: number, index: number, isLit: boolean) => {
    const [on, off] = BULBS[index % BULBS.length]!;
    const isOn = (index % 2 === 0) === isLit;
    fill(context, isOn ? on : off, x, y, 2, 2);
    if (isOn) fill(context, '#ffffff', x, y, 1, 1);
};

/** One repeating piece of a garland: a wire between two nails. */
export const GARLAND = { width: 80, height: 10 };
export const drawGarland = (isLit: boolean): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(GARLAND.width, GARLAND.height);
    const span = GARLAND.width / 2;
    const sag = (x: number) => Math.round(4 * (1 - ((x % span) / (span / 2) - 1) ** 2));
    for (let x = 0; x < GARLAND.width; x++) fill(context, '#1f3a2a', x, 1 + sag(x), 1, 1);
    for (const nail of [0, span]) fill(context, '#c9c4b8', nail, 0, 1, 2);
    for (let i = 0; i < 10; i++) {
        const x = i * 8 + 4;
        fill(context, INK, x - 1, 2 + sag(x), 4, 4);
        drawBulb(context, x, 3 + sag(x), i, isLit);
    }
    return canvas;
};

/** A long low heap of snow with an uneven edge. `y` is the line it lies on. */
export const drawDrift = (context: Context, x: number, y: number, width: number, tall: number, seed: number) => {
    const random = createRandom(seed);
    let height = 1 + Math.floor(random() * tall);
    let below = 0;
    for (let left = 0; left < width; left++) {
        if (random() > 0.72) height = Math.max(1, Math.min(tall, height + (random() > 0.5 ? 1 : -1)));
        if (random() > 0.8) below = Math.floor(random() * 3);
        // Both ends get thinner.
        const here = Math.min(height, left + 1, width - left);
        fill(context, SNOW.main, x + left, y - here, 1, here + below);
        fill(context, SNOW.light, x + left, y - here, 1, 1);
        fill(context, SNOW.dark, x + left, y + below, 1, 1);
    }
};

/** Snow on everything that looks up in a picture with an outline. */
export const withSnow = (source: HTMLCanvasElement, depth: number, seed: number): HTMLCanvasElement => {
    const { width, height } = source;
    const { canvas, context } = createCanvas(width, height);
    context.drawImage(source, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const random = createRandom(seed);
    const isSolid = (x: number, y: number) => y < height && data[(y * width + x) * 4 + 3] === 255;
    const isOutline = (x: number, y: number) => data[(y * width + x) * 4]! < 0x20 && data[(y * width + x) * 4 + 1]! < 0x20;
    for (let x = 0; x < width; x++) {
        let y = 0;
        while (y < height && (!isSolid(x, y) || isOutline(x, y))) y++;
        const deep = depth + Math.floor(random() * 3) - 1;
        for (let i = 0; i < deep && isSolid(x, y + i) && !isOutline(x, y + i); i++) {
            fill(context, i === deep - 1 ? SNOW.dark : i < 2 ? SNOW.light : SNOW.main, x, y + i, 1, 1);
        }
    }
    return canvas;
};

/** Lights on the pine, from the top down. */
const TREE_LIGHTS = [[19, 11], [15, 15], [23, 17], [18, 19], [13, 24], [21, 24], [27, 27], [16, 29], [10, 34], [23, 33], [29, 37], [17, 37]] as const;

/** A decorated pine with a star, 40×50. It stands on the point 20, 45. */
export const drawNewYearTree = (look: number, isLit: boolean, isSnowy = true): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(40, 50);
    context.drawImage(withOutline(drawPineShape(look, isSnowy)), 4, 2);
    TREE_LIGHTS.forEach(([x, y], index) => drawBulb(context, x, y, index + look, isLit));
    const star = createCanvas(7, 7);
    for (const [y, half] of [[0, 0], [1, 0], [2, 3], [3, 2], [4, 1], [5, 2]] as const) fill(star.context, '#ffcc57', 3 - half, y, half * 2 + 1, 1);
    fill(star.context, isLit ? '#ffffff' : '#ffe7a0', 3, 1, 1, 3);
    fill(star.context, '#ffcc57', 3, 5, 1, 1);
    context.drawImage(withOutline(star.canvas), 15, 0);
    return canvas;
};

const GIFTS = [
    { paper: '#b83a34', light: '#dd6a58', ribbon: '#ffd75e' },
    { paper: '#2f6f8c', light: '#5b9fbd', ribbon: '#f4f8fc' },
    { paper: '#4f8a3f', light: '#7fb869', ribbon: '#e2574a' },
] as const;

const drawGift = (context: Context, x: number, y: number, width: number, height: number, look: number) => {
    const { paper, light, ribbon } = GIFTS[look % GIFTS.length]!;
    const middle = x + Math.floor(width / 2) - 1;
    plate(context, paper, x, y, width, height);
    fill(context, light, x + 1, y + 1, width - 2, 1);
    fill(context, ribbon, middle, y + 1, 2, height - 2);
    fill(context, ribbon, x + 1, y + Math.floor(height / 2), width - 2, 1);
    // The bow.
    fill(context, INK, middle - 3, y - 3, 8, 4);
    fill(context, ribbon, middle - 2, y - 2, 2, 2);
    fill(context, ribbon, middle + 2, y - 2, 2, 2);
    fill(context, ribbon, middle, y - 1, 2, 2);
};

/** Three gifts together, 28×18. */
export const drawGifts = (look: number): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(28, 18);
    fill(context, SNOW_SHADE, 3, 16, 25, 2);
    drawGift(context, 9, 3, 11, 13, look);
    drawGift(context, 1, 8, 10, 9, look + 1);
    drawGift(context, 17, 9, 9, 8, look + 2);
    return canvas;
};

/** A snowman with a bucket and a scarf, 28×36. */
export const drawSnowman = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(24, 32);
    const ball = (y: number, radius: number) => {
        disc(context, SNOW.dark, 11, y, radius);
        disc(context, SNOW.main, 10, y, radius - 1);
        disc(context, SNOW.light, 9, y - 1, Math.max(1, radius - 3));
    };
    ball(23, 8);
    fill(context, INK, 5, 17, 12, 1);
    ball(12, 5);
    // A line between the balls, the scarf over it, the buttons and the face.
    fill(context, '#b83a34', 6, 16, 11, 3);
    fill(context, '#dd6a58', 6, 16, 11, 1);
    fill(context, '#b83a34', 14, 18, 3, 6);
    fill(context, '#ffd75e', 14, 22, 3, 1);
    for (const y of [21, 25]) fill(context, INK, 9, y, 2, 2);
    fill(context, INK, 8, 11, 1, 2);
    fill(context, INK, 12, 11, 1, 2);
    fill(context, '#ef8a2c', 10, 13, 5, 1);
    fill(context, '#ef8a2c', 10, 14, 2, 1);
    // The bucket.
    fill(context, '#5f8794', 7, 2, 8, 6);
    fill(context, '#8fb4c0', 7, 2, 2, 6);
    fill(context, '#3f5f6b', 6, 7, 10, 1);
    // Arms.
    for (let i = 0; i < 4; i++) {
        fill(context, '#6b4528', 3 - i, 18 - i, 2, 1);
        fill(context, '#6b4528', 19 + i, 18 - i, 2, 1);
    }
    return withOutline(canvas);
};

/** Flakes: far, middle and near ones. */
export const drawFlakes = (): HTMLCanvasElement[] =>
    [1, 2, 3].map((size) => {
        const { canvas, context } = createCanvas(size, size);
        if (size < 3) fill(context, size === 1 ? '#e6eff8' : '#ffffff', 0, 0, size, size);
        else {
            fill(context, '#ffffff', 1, 0, 1, 3);
            fill(context, '#ffffff', 0, 1, 3, 1);
        }
        return canvas;
    });
