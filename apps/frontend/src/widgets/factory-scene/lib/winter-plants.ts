import { createCanvas, disc, fill, INK } from '@/shared/lib/pixi/pixel-art';
import { createRandom } from '@/shared/lib/random';
import { drawGifts, drawNewYearTree, drawSnowman, SNOW, SNOW_SHADE, withSnow } from '@/shared/lib/season/winter-art';
import { canvasFor, drawBush, drawStone, drawTree, shadeFor, type Drawing, type Kind, type Plant } from './plants';

/** Shadows on the snow are blue. */
const onSnow = (drawing: Drawing): Drawing => {
    if (!drawing.shade) return drawing;
    const { canvas, context } = createCanvas(drawing.shade.width, drawing.shade.height);
    context.drawImage(drawing.shade, 0, 0);
    context.globalCompositeOperation = 'source-in';
    fill(context, SNOW_SHADE, 0, 0, canvas.width, canvas.height);
    return { ...drawing, shade: canvas };
};

const snowy = (drawing: Drawing, depth: number, seed: number): Drawing => ({
    ...onSnow(drawing),
    canvas: withSnow(drawing.canvas, depth, seed),
});

const drawDecoratedPine = (look: number, isLit: boolean): Drawing => {
    const art = { canvas: drawNewYearTree(look, isLit), footX: 20, footY: 45 };
    return onSnow({ ...art, shade: shadeFor(art, 12) });
};

/** Dry grass that looks out of a small heap of snow. */
const drawDryTuft = (look: number): Drawing => {
    const art = canvasFor(18, 14, 8, 12);
    const { context } = art;
    const random = createRandom(look * 19 + 3);
    for (let i = 0; i < 6; i++) {
        const tall = 4 + Math.floor(random() * 5);
        fill(context, i % 2 ? '#a08a4e' : '#c2ab68', 4 + i * 2, 12 - tall, 1, tall);
    }
    for (const [y, half, color] of [[9, 4, SNOW.light], [10, 6, SNOW.light], [11, 7, SNOW.main], [12, 8, SNOW.dark]] as const) {
        fill(context, color, 9 - half, y, half * 2, 1);
    }
    return art;
};

/** The pond is frozen, with the traces of skates. */
const drawIce = (): Drawing => {
    const art = canvasFor(80, 36, 40, 18);
    const { context } = art;
    const oval = (color: string, half: number, tall: number, dy = 0) => {
        for (let row = -tall; row <= tall; row++) {
            const width = Math.floor(half * Math.sqrt(1 - (row / (tall + 0.5)) ** 2) + Math.sin(row * 1.3) * 1.2);
            fill(context, color, 40 - width, 18 + row + dy, width * 2, 1);
        }
    };
    oval(SNOW.dark, 38, 15);
    oval(SNOW.light, 37, 14, -1);
    oval(INK, 33, 12);
    oval('#6fa6c4', 32, 11);
    oval('#8fc0d8', 31, 9, 1);
    oval('#a9d3e4', 25, 6, 1);
    for (let i = 0; i < 9; i++) {
        fill(context, '#e6f5fb', 22 + i, 21 - i, 2, 1);
        fill(context, '#e6f5fb', 28 + i, 22 - i, 1, 1);
    }
    for (let x = 0; x < 26; x++) fill(context, '#d3ebf4', 40 + x, 18 + Math.round(Math.sin(x / 4) * 3), 1, 1);
    for (const [x, tall] of [[66, 10], [68, 13], [70, 9]] as const) {
        fill(context, '#a08a4e', x, 24 - tall, 1, tall);
        fill(context, '#6b4528', x, 23 - tall, 1, 4);
        fill(context, SNOW.light, x, 22 - tall, 1, 1);
    }
    disc(context, SNOW.light, 68, 25, 2);
    return art;
};

const drawSnowmanHere = (): Drawing => {
    const art = canvasFor(34, 38, 13, 34);
    art.context.drawImage(drawSnowman(), 1, 1);
    return onSnow({ ...art, shade: shadeFor(art, 11) });
};

const drawGiftsHere = (look: number): Drawing => ({ canvas: drawGifts(look), footX: 13, footY: 16 });

const change = (kind: Kind, to: Partial<Kind>): Kind => ({ ...kind, bends: 0, ...to });

/** The same yard in winter: everything stays in its place, only dressed for the holidays. */
export const dressForWinter = (plants: readonly Plant[], width: number): Plant[] => {
    // The tree nearest to the middle of the top becomes a snowman, so the first screen always has one.
    const far = ({ x, y }: Plant) => Math.abs(x - width * 0.5) + Math.abs(y - 90) * 2;
    const [snowman] = plants.filter(({ kind }) => kind.name === 'tree').sort((a, b) => far(a) - far(b));
    return plants.map((plant) => {
        const { kind, look } = plant;
        const to = (part: Partial<Kind>): Plant => ({ ...plant, kind: change(kind, part) });
        if (plant === snowman) return to({ name: 'snowman', draw: drawSnowmanHere });
        switch (kind.name) {
            case 'tree':
                return to({ draw: (one) => snowy(drawTree(one), 6, one + 3), bends: kind.bends });
            case 'pine':
                return to({ draw: drawDecoratedPine, bends: kind.bends });
            case 'bush':
                return to({ draw: (one) => snowy(drawBush(one), 4, one + 11), bends: kind.bends });
            case 'stone':
                return to({ draw: (one) => snowy(drawStone(one), 3, one + 23) });
            case 'pond':
                return to({ draw: drawIce });
            case 'flowers':
                return look < 2 ? to({ name: 'gifts', draw: drawGiftsHere }) : to({ name: 'tuft', draw: drawDryTuft });
            default:
                return to({ draw: drawDryTuft });
        }
    });
};
