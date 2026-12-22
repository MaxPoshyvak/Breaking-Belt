import { createCanvas, drawRows, fill, INK, noise, type Context } from '@/shared/lib/pixi/pixel-art';
import { createRandom } from '@/shared/lib/random';

/** Fresh grass. The noise is close in color, so boxes and signs stay easy to see. */
const GRASS = ['#5f8a3c', '#638d3e', '#5b853a', '#557d37'];
const SHADE = 'rgb(20 34 18 / 0.35)';

/** A soft spot of another shade. Its edge is broken into single pixels instead of a blur. */
const drawPatch = (context: Context, color: string, x: number, y: number, half: number, random: () => number) => {
    const tall = half * 0.55;
    for (let row = -Math.ceil(tall); row <= tall; row++) {
        for (let column = -half; column <= half; column++) {
            const far = (column / half) ** 2 + (row / tall) ** 2;
            if (far < 1 && random() > far * far) fill(context, color, x + column, y + row, 1, 1);
        }
    }
};

const drawBlades = (context: Context, x: number, y: number, color: string) => {
    fill(context, color, x, y, 1, 2);
    fill(context, color, x + 2, y - 1, 1, 3);
    fill(context, color, x + 4, y, 1, 2);
};

export const drawGrass = (context: Context, width: number, height: number) => {
    const random = createRandom(91);
    noise(context, GRASS, 0, 0, width, height, 7);
    const spots = (width * height) / 5200;
    for (let i = 0; i < spots; i++) {
        const color = ['rgb(122 160 66 / 0.55)', 'rgb(72 112 48 / 0.5)', 'rgb(104 148 64 / 0.6)'][i % 3]!;
        drawPatch(context, color, Math.floor(random() * width), Math.floor(random() * height), 14 + Math.floor(random() * 30), random);
    }
    for (let i = 0; i < (width * height) / 520; i++) {
        drawBlades(context, Math.floor(random() * width), Math.floor(random() * height), random() > 0.45 ? '#7dab4b' : '#4b7033');
    }
    // Clover and small white flowers.
    for (let i = 0; i < (width * height) / 2600; i++) {
        const x = Math.floor(random() * width);
        const y = Math.floor(random() * height);
        fill(context, i % 4 ? '#8fbd58' : '#e9ecc9', x, y, 1, 1);
        fill(context, i % 4 ? '#8fbd58' : '#e9ecc9', x + 2, y + 1, 1, 1);
    }
};

/** Bare ground where people walk. */
export const drawWorn = (context: Context, x: number, y: number, width: number, height: number) => {
    const random = createRandom(x + y * 3 + 11);
    for (let i = 0; i < (width * height) / 260; i++) {
        const color = i % 2 ? 'rgb(139 116 72 / 0.42)' : 'rgb(120 98 60 / 0.4)';
        drawPatch(context, color, x + Math.floor(random() * width), y + Math.floor(random() * height), 9 + Math.floor(random() * 9), random);
    }
};

/** Grass that grows over the edge of the planks. */
export const drawEdgeGrass = (context: Context, x: number, y: number, width: number, seed: number) => {
    const random = createRandom(seed);
    for (let left = x; left < x + width; left += 3 + Math.floor(random() * 16)) {
        const blades = 2 + Math.floor(random() * 4);
        for (let i = 0; i < blades; i++) {
            const tall = 2 + Math.floor(random() * 4);
            fill(context, ['#4b7033', '#5f8a3c', '#7dab4b'][Math.floor(random() * 3)]!, left + i, y - tall, 1, tall + 1);
        }
    }
};

const CAT = {
    '#': INK, o: '#e08a3a', l: '#f5ae5c', d: '#b2622a', w: '#f9e2bd', p: '#e58b8b', '-': SHADE,
};
/** Curled up, with the head on the paws. */
const CAT_ROWS = [
    '...........#######..........',
    '.........##lllollo##........',
    '..#...#.#llodoolodoo#.......',
    '.#o#.#o#looodooodooood#.....',
    '.#pooop#oooodooodoooodo#....',
    '.#ooooo#ooooooooooooooo#....',
    '#o##o##o#oooooooooooooodo#..',
    '#ooopooo#ooooooooooooooo##..',
    '#owwwwwo#wwwoooooooooo##oo#.',
    '.#owwwo##wwwwwo######ooood#.',
    '..#####ww##oooooodooodooo#..',
    '..-########################-',
    '....----------------------..',
];
const shiftRows = (rows: readonly string[], change: Record<number, string>) => rows.map((row, y) => change[y] ?? row);

/** A cat that sleeps in the warm place near the furnace: it breathes in, breathes out, and an ear twitches. */
export const drawCat = (): { sleep: HTMLCanvasElement[]; twitch: HTMLCanvasElement } => {
    const breath = shiftRows(CAT_ROWS, {
        0: '............................',
        1: '...........#######..........',
        2: '..#...#..##lllollo##........',
        3: '.#o#.#o##lloodooodooo##.....',
    });
    const twitch = shiftRows(CAT_ROWS, { 2: '......#.#llodoolodoo#.......', 3: '.##..#o#looodooodooood#.....' });
    return { sleep: [drawRows(CAT_ROWS, CAT), drawRows(breath, CAT)], twitch: drawRows(twitch, CAT) };
};

/** The shadow of a cloud: a dark middle and a lighter edge, no blur. */
export const drawCloudShade = (): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(300, 130);
    const lumps = [[95, 70, 60, 34], [160, 55, 75, 42], [215, 78, 62, 32], [130, 90, 80, 28]] as const;
    for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
            const near = Math.min(...lumps.map(([cx, cy, w, h]) => ((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));
            if (near < 1) fill(context, near < 0.78 ? '#0c1f2c' : 'rgb(12 31 44 / 0.5)', x, y, 1, 1);
        }
    }
    return canvas;
};

export const drawButterfly = (): HTMLCanvasElement[] =>
    [3, 1].map((wing) => {
        const { canvas, context } = createCanvas(7, 5);
        fill(context, '#fff3d6', 3 - wing, 0, wing, 3);
        fill(context, '#fff3d6', 4, 0, wing, 3);
        fill(context, '#ffb84d', 3 - Math.min(wing, 2), 3, Math.min(wing, 2), 2);
        fill(context, '#ffb84d', 4, 3, Math.min(wing, 2), 2);
        fill(context, INK, 3, 0, 1, 5);
        return canvas;
    });
