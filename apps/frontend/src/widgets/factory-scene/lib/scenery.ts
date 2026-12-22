import { createCanvas, createRandom, disc, fill, INK, noise, plate, type Context } from '@/shared/lib/pixi/pixel-art';

/** Fresh grass. The noise is close in color, so boxes and signs stay easy to see. */
const GRASS = ['#5f8a3c', '#668f40', '#587f37', '#507432'];
const SHADE = 'rgb(20 34 18 / 0.35)';

export const drawGrass = (context: Context, width: number, height: number) => {
    noise(context, GRASS, 0, 0, width, height, 7);
    const random = createRandom(91);
    // Big soft patches first, small blades on top.
    for (let i = 0; i < (width * height) / 9000; i++) {
        const x = Math.floor(random() * width);
        const y = Math.floor(random() * height);
        const color = random() > 0.5 ? 'rgb(132 168 72 / 0.22)' : 'rgb(48 84 44 / 0.2)';
        const size = 8 + Math.floor(random() * 14);
        for (let row = -size; row <= size; row += 2) {
            const half = Math.floor(Math.sqrt(size * size - row * row) * 1.7);
            fill(context, color, x - half, y + Math.floor(row / 2), half * 2, 1);
        }
    }
    for (let i = 0; i < (width * height) / 420; i++) {
        const x = Math.floor(random() * width);
        const y = Math.floor(random() * height);
        const color = random() > 0.5 ? '#7fae4c' : '#456a2f';
        fill(context, color, x, y, 1, 2);
        fill(context, color, x + 2, y - 1, 1, 3);
        fill(context, color, x + 4, y, 1, 2);
    }
};

const drawCrown = (context: Context, x: number, y: number, radius: number, colors: readonly [string, string, string]) => {
    const [dark, middle, light] = colors;
    const lumps = [
        [0, 0, radius],
        [-radius + 2, 4, radius - 3],
        [radius - 2, 4, radius - 3],
    ] as const;
    for (const [dx, dy, size] of lumps) disc(context, INK, x + dx, y + dy, size + 1);
    for (const [dx, dy, size] of lumps) disc(context, dark, x + dx, y + dy, size);
    for (const [dx, dy, size] of lumps) disc(context, middle, x + dx - 1, y + dy - 2, size - 2);
    disc(context, light, x - 3, y - 4, Math.max(2, radius - 6));
    const random = createRandom(x * 31 + y * 7 + 1);
    for (let i = 0; i < radius * 2; i++) {
        const px = x + Math.floor((random() - 0.5) * radius * 2);
        const py = y + Math.floor((random() - 0.6) * radius);
        fill(context, random() > 0.5 ? light : dark, px, py, 2, 1);
    }
};

const TREE = [
    ['#34622f', '#4a8038', '#6da345'],
    ['#8d4a1e', '#c2702a', '#e79a3c'],
    ['#3a6b45', '#4f8f55', '#7ab568'],
] as const;

const drawTree = (context: Context, x: number, y: number, kind: number) => {
    for (let row = 0; row < 5; row++) fill(context, SHADE, x - 12 + row * 2, y - 2 + row, 30 - row * 3, 1);
    plate(context, '#6b4528', x - 3, y - 13, 7, 14);
    fill(context, '#8a5c37', x - 2, y - 12, 1, 12);
    drawCrown(context, x, y - 22, 12, TREE[kind % TREE.length]!);
};

const drawPine = (context: Context, x: number, y: number) => {
    for (let row = 0; row < 4; row++) fill(context, SHADE, x - 8 + row * 2, y - 1 + row, 24 - row * 3, 1);
    plate(context, '#6b4528', x - 2, y - 6, 5, 7);
    for (const [top, size] of [[y - 20, 12], [y - 29, 10], [y - 37, 7]] as const) {
        for (let row = 0; row <= size + 2; row++) {
            const half = Math.round((row / (size + 2)) * size);
            fill(context, INK, x - half - 1, top + row, half * 2 + 3, 1);
            if (row > 0 && row < size + 2) {
                fill(context, '#2f5f45', x - half, top + row, half * 2 + 1, 1);
                fill(context, '#48805a', x - half, top + row, half, 1);
            }
        }
        fill(context, INK, x - size, top + size + 2, size * 2 + 1, 1);
    }
};

const drawBush = (context: Context, x: number, y: number, kind: number) => {
    fill(context, SHADE, x - 6, y + 1, 18, 2);
    for (const [dx, size] of [[-5, 4], [4, 5]] as const) disc(context, INK, x + dx, y - 4, size + 1);
    for (const [dx, size] of [[-5, 4], [4, 5]] as const) disc(context, '#3f7134', x + dx, y - 4, size);
    for (const [dx, size] of [[-6, 2], [3, 3]] as const) disc(context, '#62963f', x + dx, y - 6, size);
    const berry = ['#e2574a', '#f3c14b', '#e58bb0'][kind % 3]!;
    for (const [dx, dy] of [[-6, -3], [-2, -5], [3, -2], [6, -6], [1, -7]] as const) fill(context, berry, x + dx, y + dy, 2, 2);
};

const FLOWERS = ['#f6f0dc', '#ffcc57', '#e97b6a', '#b99be8', '#f2a3c4'];
const drawFlowers = (context: Context, x: number, y: number, kind: number) => {
    const color = FLOWERS[kind % FLOWERS.length]!;
    for (const [dx, dy] of [[0, 0], [7, 3], [3, 7], [-5, 5], [12, 7]] as const) {
        fill(context, '#3f6b2c', x + dx + 1, y + dy + 2, 1, 3);
        fill(context, color, x + dx, y + dy, 3, 1);
        fill(context, color, x + dx + 1, y + dy - 1, 1, 3);
        fill(context, '#8a5a1c', x + dx + 1, y + dy, 1, 1);
    }
};

const drawStone = (context: Context, x: number, y: number) => {
    fill(context, SHADE, x - 4, y + 1, 14, 2);
    disc(context, INK, x, y - 3, 5);
    disc(context, INK, x + 5, y - 1, 3);
    disc(context, '#8c9196', x, y - 3, 4);
    disc(context, '#777c82', x + 5, y - 1, 2);
    fill(context, '#b6babd', x - 2, y - 6, 3, 1);
};

const drawPond = (context: Context, x: number, y: number) => {
    const oval = (color: string, half: number, tall: number) => {
        for (let row = -tall; row <= tall; row++) {
            const width = Math.floor(half * Math.sqrt(1 - (row / (tall + 0.5)) ** 2));
            fill(context, color, x - width, y + row, width * 2, 1);
        }
    };
    oval('#c9b27a', 36, 14);
    oval(INK, 33, 12);
    oval('#2f7d96', 32, 11);
    oval('#46a0b5', 27, 8);
    for (const [dx, dy, width] of [[-16, -3, 9], [4, -5, 12], [-4, 3, 8], [12, 2, 7]] as const) fill(context, '#8fd3da', x + dx, y + dy, width, 1);
    disc(context, '#4f8f45', x - 14, y + 4, 3);
    disc(context, '#4f8f45', x + 18, y - 1, 2);
    fill(context, '#f2a3c4', x - 15, y + 3, 2, 2);
};

interface Area {
    x: number;
    y: number;
    width: number;
    height: number;
}

interface Kind {
    /** Room around the point where it stands. */
    left: number;
    up: number;
    right: number;
    down: number;
    draw: (context: Context, x: number, y: number, kind: number) => void;
}

const POND: Kind = { left: 40, up: 18, right: 40, down: 18, draw: drawPond };
const BIG: readonly Kind[] = [
    { left: 17, up: 38, right: 20, down: 6, draw: drawTree },
    { left: 15, up: 40, right: 18, down: 6, draw: drawPine },
];
const SMALL: readonly Kind[] = [
    { left: 12, up: 12, right: 14, down: 5, draw: drawBush },
    { left: 7, up: 3, right: 17, down: 12, draw: drawFlowers },
    { left: 7, up: 3, right: 17, down: 12, draw: drawFlowers },
    { left: 7, up: 10, right: 12, down: 5, draw: drawStone },
];

/** Puts trees, bushes and flowers where nothing else stands. Always the same for the same size. */
export const drawPlants = (context: Context, width: number, height: number, taken: readonly Area[]) => {
    const areas = [...taken];
    const random = createRandom(417);
    const placed: { x: number; y: number; draw: () => void }[] = [];
    const put = (kinds: readonly Kind[], tries: number) => {
        for (let i = 0; i < tries; i++) {
            const kind = kinds[Math.floor(random() * kinds.length)]!;
            const x = Math.floor(random() * width);
            const y = Math.floor(random() * height);
            const look = Math.floor(random() * 100);
            const area = { x: x - kind.left, y: y - kind.up, width: kind.left + kind.right, height: kind.up + kind.down };
            const isFree = areas.every(
                (one) =>
                    area.x >= one.x + one.width ||
                    area.x + area.width <= one.x ||
                    area.y >= one.y + one.height ||
                    area.y + area.height <= one.y,
            );
            if (!isFree || area.y < 24) continue;
            areas.push(area);
            placed.push({ x, y, draw: () => kind.draw(context, x, y, look) });
        }
    };
    const size = (width * height) / 10_000;
    put([POND], 2);
    put(BIG, size * 2.2);
    put(SMALL, size * 6);
    for (const { draw } of placed.sort((a, b) => a.y - b.y)) draw();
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

/** A cat that sleeps in the warm place near the furnace. It breathes and moves its tail. */
export const drawCat = (): HTMLCanvasElement[] =>
    [0, 1].map((frame) => {
        const { canvas, context } = createCanvas(28, 15);
        fill(context, SHADE, 3, 12, 24, 2);
        const back = 1 - frame;
        for (const [color, grow] of [[INK, 1], ['#e08a3a', 0]] as const) {
            disc(context, color, 15, 7 + back, 4 + grow);
            fill(context, color, 10 - grow, 5 + back - grow, 10 + grow * 2, 7 - back + grow * 2);
            disc(context, color, 7, 8, 3 + grow);
            fill(context, color, 4 - grow, 3 - grow, 2 + grow * 2, 4);
            fill(context, color, 9 - grow, 3 - grow, 2 + grow * 2, 4);
        }
        for (const x of [13, 16, 19]) fill(context, '#b2622a', x, 4 + back, 1, 4);
        fill(context, INK, 5, 8, 2, 1);
        fill(context, INK, 9, 8, 1, 1);
        fill(context, '#f6d9b0', 6, 10, 3, 1);
        // The tail.
        fill(context, INK, 20, 9, 7, 4);
        fill(context, '#e08a3a', 20, 10, 6, 2);
        if (frame) {
            fill(context, INK, 24, 6, 4, 5);
            fill(context, '#e08a3a', 25, 7, 2, 4);
        }
        return canvas;
    });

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
