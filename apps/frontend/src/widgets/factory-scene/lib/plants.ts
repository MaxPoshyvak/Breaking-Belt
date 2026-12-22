import { createCanvas, disc, fill, INK, lean, plate, withOutline, type Context } from '@/shared/lib/pixi/pixel-art';
import { createRandom } from '@/shared/lib/random';

const SHADE = 'rgb(20 34 18 / 0.35)';

/** Dark, middle, light and the brightest leaves. */
type Leaves = readonly [string, string, string, string];

const CROWNS: readonly { leaves: Leaves; trunk: readonly [string, string] }[] = [
    { leaves: ['#2f5a2b', '#437a34', '#5f9a3f', '#86bd52'], trunk: ['#6b4528', '#8a5c37'] },
    { leaves: ['#8a441b', '#b96526', '#dd8f35', '#f3bb58'], trunk: ['#5d3b23', '#7d5333'] },
    { leaves: ['#33633f', '#47854f', '#68a75f', '#97cb7c'], trunk: ['#cfc8b6', '#ece4d0'] },
];

/** Leaves in small heaps: light ones at the top left, dark ones at the bottom right. */
const drawCrown = (lumps: readonly (readonly [number, number, number])[], size: number, leaves: Leaves, seed: number) => {
    const { canvas, context } = createCanvas(size, size);
    for (const [x, y, radius] of lumps) disc(context, leaves[0], x, y, radius);
    context.globalCompositeOperation = 'source-atop';
    const random = createRandom(seed);
    const heaps = Array.from({ length: size * 4 }, () => {
        const [cx, cy, radius] = lumps[Math.floor(random() * lumps.length)]!;
        const angle = random() * Math.PI * 2;
        const far = Math.sqrt(random()) * radius;
        const x = Math.round(cx + Math.cos(angle) * far);
        const y = Math.round(cy + Math.sin(angle) * far);
        // How much the heap is turned to the light, inside its own lump and in the whole crown.
        const own = (-(x - cx) * 0.55 - (y - cy) * 0.85) / radius;
        const whole = (-(x - size / 2) * 0.55 - (y - size / 2) * 0.85) / (size / 2);
        return { x, y, light: own * 0.6 + whole * 0.6 + (random() - 0.5) * 0.35 };
    }).sort((a, b) => a.light - b.light);
    for (const { x, y, light } of heaps) {
        const tone = light > 0.62 ? 3 : light > 0.22 ? 2 : light > -0.3 ? 1 : 0;
        fill(context, leaves[tone]!, x - 1, y - 1, 3, 2);
        fill(context, leaves[tone]!, x, y - 2, 2, 1);
        fill(context, leaves[Math.max(0, tone - 1)]!, x, y + 1, 2, 1);
    }
    return withOutline(canvas);
};

const drawShade = (context: Context, x: number, y: number, half: number) => {
    for (let row = -2; row <= 3; row++) {
        const width = Math.round(half * Math.sqrt(1 - (row / 4) ** 2));
        fill(context, SHADE, x - width + 4, y + row, width * 2, 1);
    }
};

/** A picture and the point in it that stands on the ground. */
interface Drawing {
    canvas: HTMLCanvasElement;
    /** The shadow stays where it is when the wind blows. */
    shade?: HTMLCanvasElement;
    footX: number;
    footY: number;
}

const canvasFor = (width: number, height: number, footX: number, footY: number) => ({
    ...createCanvas(width, height),
    footX,
    footY,
});

const shadeFor = ({ canvas, footX, footY }: Drawing, half: number) => {
    const shade = createCanvas(canvas.width, canvas.height);
    drawShade(shade.context, footX, footY, half);
    return shade.canvas;
};

const drawTree = (look: number): Drawing => {
    const { leaves, trunk } = CROWNS[look % CROWNS.length]!;
    const art = canvasFor(44, 50, 21, 45);
    const { context } = art;
    plate(context, trunk[0], 18, 30, 7, 16);
    fill(context, trunk[1], 19, 30, 2, 15);
    fill(context, INK, 16, 45, 11, 1);
    if (look % CROWNS.length === 2) for (const y of [35, 39, 42]) fill(context, '#5a5548', 19 + (y % 3), y, 3, 1);
    const isWide = look % 2 === 0;
    const lumps = isWide
        ? ([[17, 14, 11], [9, 20, 7], [26, 20, 8], [17, 23, 9]] as const)
        : ([[17, 11, 9], [12, 20, 9], [23, 20, 9], [17, 24, 8]] as const);
    context.drawImage(drawCrown(lumps, 36, leaves, look * 97 + 13), 3, 0);
    return { ...art, shade: shadeFor(art, 15) };
};

const drawPine = (look: number): Drawing => {
    const [dark, middle, light] = look % 2 ? ['#24503c', '#336b4c', '#4f8d62'] : ['#2a5a40', '#3c7853', '#5b9b6c'];
    const { canvas, context } = createCanvas(30, 42);
    const random = createRandom(look * 31 + 7);
    fill(context, '#6b4528', 13, 34, 4, 8);
    fill(context, '#8a5c37', 13, 34, 1, 8);
    for (const [top, tall, wide] of [[19, 17, 13], [10, 15, 10], [1, 14, 7]] as const) {
        for (let row = 0; row < tall; row++) {
            // The branches hang down in steps.
            const half = Math.round((row / tall) * wide * (row % 4 === 3 ? 1 : 0.88));
            fill(context, middle!, 15 - half, top + row, half * 2, 1);
            fill(context, light!, 15 - half, top + row, Math.ceil(half * 0.5), 1);
            fill(context, dark!, 15 + Math.floor(half * 0.35), top + row, half - Math.floor(half * 0.35), 1);
            if (row > 4) fill(context, random() > 0.5 ? dark! : light!, 15 + Math.floor((random() - 0.6) * half), top + row, 2, 1);
        }
        fill(context, dark!, 15 - wide + 1, top + tall - 1, wide * 2 - 2, 1);
    }
    const outlined = withOutline(canvas);
    const art = canvasFor(40, 50, 20, 45);
    art.context.drawImage(outlined, 4, 2);
    return { ...art, shade: shadeFor(art, 12) };
};

const drawBush = (look: number): Drawing => {
    const art = canvasFor(28, 20, 13, 16);
    const { context } = art;
    const leaves = CROWNS[look % 5 === 4 ? 2 : 0]!.leaves;
    context.drawImage(drawCrown([[7, 9, 5], [16, 8, 7], [11, 6, 5]], 24, leaves, look * 53 + 5), 1, 0);
    const [berry, shine] = [['#d84a40', '#ff9a86'], ['#f0b93c', '#fff0b0'], ['#e07aa8', '#ffc6dc']][look % 3]!;
    for (const [x, y] of [[5, 8], [10, 5], [13, 11], [18, 6], [20, 11], [8, 12]] as const) {
        fill(context, berry!, x, y, 2, 2);
        fill(context, shine!, x, y, 1, 1);
    }
    return { ...art, shade: shadeFor(art, 11) };
};

const PETALS = ['#f6f0dc', '#ffcc57', '#ee7f6d', '#bba0ec', '#f4a9c8'];
const drawFlowers = (look: number): Drawing => {
    const art = canvasFor(24, 16, 10, 12);
    const { context } = art;
    const petal = PETALS[look % PETALS.length]!;
    for (const [x, y] of [[8, 3], [15, 5], [3, 7], [11, 9], [19, 9]] as const) {
        fill(context, '#3f6b2c', x + 1, y + 2, 1, 4);
        fill(context, '#6d9c3e', x + 2, y + 4, 1, 1);
        fill(context, petal, x, y, 3, 1);
        fill(context, petal, x + 1, y - 1, 1, 3);
        fill(context, '#b8741f', x + 1, y, 1, 1);
    }
    return art;
};

/** High grass and reeds. */
const drawTuft = (look: number): Drawing => {
    const art = canvasFor(16, 14, 7, 12);
    const random = createRandom(look * 19 + 3);
    for (let i = 0; i < 8; i++) {
        const tall = 4 + Math.floor(random() * 6);
        const x = 3 + i;
        fill(art.context, i % 3 ? '#4a7431' : '#7fae4c', x, 12 - tall, 1, tall);
        if (i % 3 === 0) fill(art.context, '#a3cc64', x, 12 - tall, 1, 1);
    }
    return art;
};

const drawStone = (look: number): Drawing => {
    const { canvas, context } = createCanvas(16, 11);
    disc(context, '#7f858b', 6, 6, 4);
    disc(context, '#7f858b', look % 2 ? 11 : 10, 8, 2);
    context.globalCompositeOperation = 'source-atop';
    fill(context, '#a3a8ac', 2, 2, 6, 3);
    fill(context, '#c3c7c8', 4, 2, 3, 1);
    fill(context, '#5f656c', 3, 9, 12, 2);
    if (look % 3 === 0) fill(context, '#6f9a45', 5, 2, 5, 1);
    const art = canvasFor(22, 16, 8, 11);
    drawShade(art.context, 9, 11, 7);
    art.context.drawImage(withOutline(canvas), 0, 0);
    return art;
};

const drawPond = (phase: number): Drawing => {
    const art = canvasFor(80, 36, 40, 18);
    const { context } = art;
    const oval = (color: string, half: number, tall: number, dy = 0) => {
        for (let row = -tall; row <= tall; row++) {
            const width = Math.floor(half * Math.sqrt(1 - (row / (tall + 0.5)) ** 2) + Math.sin(row * 1.3) * 1.2);
            fill(context, color, 40 - width, 18 + row + dy, width * 2, 1);
        }
    };
    oval('#4b6e31', 38, 15);
    oval('#c9b27a', 36, 14);
    oval('#a8925d', 34, 12, -1);
    oval(INK, 33, 12);
    oval('#27697f', 32, 11);
    oval('#2f7d96', 31, 9, 1);
    oval('#46a0b5', 25, 6, 1);
    // The light on the water moves with the wind.
    for (const [x, y, width] of [[24, 13, 9], [44, 12, 12], [35, 20, 8], [51, 19, 7], [29, 24, 9]] as const) {
        fill(context, '#8fd3da', x + phase * 2, y, width - Math.abs(phase) * 2, 1);
    }
    for (const [x, y, radius] of [[25, 21, 3], [58, 16, 2], [31, 23, 2]] as const) {
        disc(context, '#2b5f33', x, y + 1, radius);
        disc(context, '#5a9f4b', x, y, radius);
        fill(context, '#2f7d96', x + 1, y, radius, 1);
    }
    fill(context, '#f4a9c8', 24, 19, 3, 2);
    fill(context, '#fff0f5', 25, 18, 1, 2);
    for (const [x, tall] of [[66, 10], [68, 13], [70, 9]] as const) {
        fill(context, '#4a7431', x, 24 - tall, 1, tall);
        fill(context, '#6b4528', x, 23 - tall, 1, 4);
    }
    return art;
};

interface Kind {
    name: 'pond' | 'tree' | 'pine' | 'bush' | 'flowers' | 'tuft' | 'stone';
    /** Room around the point where it stands. */
    left: number;
    up: number;
    right: number;
    down: number;
    draw: (look: number) => Drawing;
    /** Different pictures of the same kind. */
    looks: number;
    /** How far the wind bends it, in art pixels. */
    bends: number;
}

const POND: Kind = { name: 'pond', left: 40, up: 18, right: 40, down: 18, draw: drawPond, looks: 1, bends: 0 };
const BIG: readonly Kind[] = [
    { name: 'tree', left: 19, up: 42, right: 22, down: 5, draw: drawTree, looks: 6, bends: 1.6 },
    { name: 'pine', left: 16, up: 42, right: 18, down: 5, draw: drawPine, looks: 4, bends: 1.6 },
    { name: 'tree', left: 19, up: 42, right: 22, down: 5, draw: drawTree, looks: 6, bends: 1.6 },
];
const FLOWERS: Kind = { name: 'flowers', left: 10, up: 10, right: 13, down: 4, draw: drawFlowers, looks: 5, bends: 1.2 };
const SMALL: readonly Kind[] = [
    { name: 'bush', left: 12, up: 14, right: 15, down: 4, draw: drawBush, looks: 6, bends: 1.1 },
    FLOWERS,
    FLOWERS,
    { name: 'tuft', left: 7, up: 11, right: 8, down: 2, draw: drawTuft, looks: 4, bends: 1.4 },
    { name: 'tuft', left: 7, up: 11, right: 8, down: 2, draw: drawTuft, looks: 4, bends: 1.4 },
    { name: 'stone', left: 8, up: 10, right: 13, down: 4, draw: drawStone, looks: 6, bends: 0 },
];

export interface Area {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface Plant {
    kind: Kind;
    look: number;
    x: number;
    y: number;
}

/** Finds places for trees, bushes and flowers where nothing else stands. Always the same for the same size. */
export const placePlants = (width: number, height: number, taken: readonly Area[]): Plant[] => {
    const areas = [...taken];
    const random = createRandom(417);
    const placed: Plant[] = [];
    const put = (kinds: readonly Kind[], tries: number) => {
        for (let i = 0; i < tries; i++) {
            const kind = kinds[Math.floor(random() * kinds.length)]!;
            const x = Math.floor(random() * width);
            const y = Math.floor(random() * height);
            const look = Math.floor(random() * kind.looks);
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
            placed.push({ kind, look, x, y });
        }
    };
    const size = (width * height) / 10_000;
    put([POND], 2);
    put(BIG, size * 2.6);
    put(SMALL, size * 9);
    return placed.sort((a, b) => a.y - b.y);
};

/** -1 is against the wind, 0 is straight, 1 is with the wind. */
export type Wind = -1 | 0 | 1;

/** The picture of a plant and its top left corner. */
export const drawPlant = ({ kind, look }: Pick<Plant, 'kind' | 'look'>, wind: Wind): Drawing => {
    const drawing = kind.draw(kind.name === 'pond' ? wind : look);
    const { canvas, context } = createCanvas(drawing.canvas.width, drawing.canvas.height);
    if (drawing.shade) context.drawImage(drawing.shade, 0, 0);
    context.drawImage(wind && kind.bends ? lean(drawing.canvas, wind * kind.bends) : drawing.canvas, 0, 0);
    return { canvas, footX: drawing.footX, footY: drawing.footY };
};
