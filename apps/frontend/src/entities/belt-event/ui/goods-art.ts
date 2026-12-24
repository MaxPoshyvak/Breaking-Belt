import type { Goods } from '@my-app/engine';
import type { EventType, GoodsType, ProductType } from '@my-app/types';
import { createCanvas, drawRows, fill, INK, plate, type Context } from '@/shared/lib/pixi/pixel-art';
import { TextureCache } from '@/shared/lib/pixi/texture';
import { BOX_ART, PACK_ART, PACK_PICTURE } from './box-art';

const PAPER = { base: '#fcf5e0', shade: '#a39e91', line: '#9a9280', ink: '#433f39' };

/** A sheet of paper with an edge in shadow. The size includes the outline. */
const page = (context: Context, x: number, y: number, width: number, height: number) => {
    plate(context, PAPER.base, x, y, width, height);
    fill(context, '#ffffff', x + 1, y + 1, width - 3, 1);
    fill(context, PAPER.shade, x + width - 2, y + 1, 1, height - 2);
    fill(context, PAPER.shade, x + 1, y + height - 2, width - 2, 1);
};
const textLines = (context: Context, x: number, y: number, width: number, count: number) => {
    for (let i = 0; i < count; i++) fill(context, PAPER.line, x, y + i * 2, i === count - 1 ? width - 3 : width, 1);
};
const pixels = (context: Context, color: string, points: readonly (readonly [number, number])[]) => {
    for (const [x, y] of points) fill(context, color, x, y, 1, 1);
};

const BURST = [
    '......#...#......',
    '.##..#a#.#a#..##.',
    '.#a##aaa#aaa##a#.',
    '.#aaaabbbbbaaaa#.',
    '..#aabbbbbbbaac..',
    '.##abbbrrrbbbac#.',
    '#aaabbbrrrbbbaac#',
    '.#aabbbrrrbbbaa#.',
    '..#abbbrrrbbbac#.',
    '.#aabbbrrrbbbaa#.',
    '#aaabbbbbbbbbaac#',
    '.##abbbrrrbbbac#.',
    '..#aabbrrrbbaac..',
    '.#aaaabbbbbaaac#.',
    '.#a##aac#aac##c#.',
    '.##..#c#.#c#..##.',
    '......#...#......',
];

/** Pictures of the products, 17×17. Each one shows what it is made of: paper, green, fire or a chip. */
const PRODUCT_ART: Record<ProductType, (context: Context) => void> = {
    // A thick bundle of small pages with a blue ribbon.
    digest: (context) => {
        page(context, 2, 1, 15, 14);
        page(context, 0, 3, 15, 14);
        textLines(context, 2, 6, 10, 5);
        fill(context, '#3d5f92', 1, 9, 13, 3);
        fill(context, '#6f93c8', 1, 9, 13, 1);
        fill(context, '#3d5f92', 6, 4, 3, 12);
        fill(context, '#6f93c8', 6, 4, 1, 12);
        plate(context, '#8fb0dd', 5, 8, 5, 5);
    },
    // A page with a green seal and a tick on it.
    checked_article: (context) => {
        page(context, 0, 0, 14, 16);
        fill(context, '#7cae78', 2, 2, 9, 3);
        textLines(context, 2, 7, 9, 4);
        fill(context, INK, 8, 7, 7, 9);
        fill(context, INK, 7, 8, 9, 7);
        fill(context, '#4f8f4a', 9, 8, 5, 7);
        fill(context, '#4f8f4a', 8, 9, 7, 5);
        fill(context, '#7cc476', 9, 8, 4, 1);
        pixels(context, '#ffffff', [[9, 11], [10, 12], [11, 11], [12, 10], [13, 9], [9, 12], [10, 13], [11, 12], [12, 11], [13, 10]]);
    },
    // A red folder with a photo of the fire.
    report: (context) => {
        plate(context, '#af3b26', 0, 1, 8, 5);
        plate(context, '#93311f', 0, 3, 17, 13);
        fill(context, '#cc482f', 1, 4, 14, 1);
        fill(context, '#591c11', 1, 14, 15, 1);
        plate(context, PAPER.base, 3, 5, 11, 9);
        fill(context, '#3b4660', 5, 7, 7, 5);
        pixels(context, '#f2942e', [[7, 11], [8, 11], [9, 11], [7, 10], [8, 10], [9, 10], [8, 9], [9, 9], [8, 8]]);
        pixels(context, '#ffeb99', [[8, 11], [8, 10]]);
        fill(context, '#57bfad', 5, 11, 2, 1);
        fill(context, '#57bfad', 10, 11, 2, 1);
    },
    // A dark teal case with a gold star.
    exclusive: (context) => {
        plate(context, '#2c6e69', 0, 0, 17, 17);
        fill(context, '#3a8580', 1, 1, 14, 1);
        fill(context, '#3a8580', 1, 1, 1, 14);
        fill(context, '#183b39', 1, 15, 15, 1);
        fill(context, '#1f4946', 15, 2, 1, 14);
        for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]] as const) fill(context, '#c2b276', x, y, 2, 2);
        const star = [[8, 1], [7, 3], [7, 3], [2, 13], [3, 11], [4, 9], [5, 7], [4, 9], [4, 9], [3, 4], [2, 3]] as const;
        star.forEach(([x, width], row) => fill(context, INK, x - 1, 3 + row, width + 2, 1));
        star.forEach(([x, width], row) => fill(context, row < 5 ? '#ffc936' : '#dba327', x, 3 + row, width, 1));
        fill(context, INK, 7, 13, 3, 1);
        fill(context, '#dba327', 11, 12, 4, 1);
        fill(context, '#dba327', 11, 13, 3, 1);
        fill(context, '#2c6e69', 7, 13, 3, 1);
        fill(context, INK, 7, 12, 3, 1);
        fill(context, '#fffbdd', 7, 5, 2, 3);
    },
    // A wide newspaper: a thick headline, a red picture and columns.
    front_page: (context) => {
        page(context, 0, 0, 17, 17);
        fill(context, PAPER.ink, 2, 2, 12, 3);
        for (const x of [5, 9]) fill(context, PAPER.base, x, 2, 1, 3);
        fill(context, '#af3b26', 2, 7, 6, 6);
        pixels(context, '#f9bd45', [[4, 11], [5, 11], [4, 10], [5, 10], [5, 9], [4, 12], [5, 12], [3, 12], [6, 12]]);
        textLines(context, 9, 7, 5, 4);
        fill(context, PAPER.line, 2, 14, 12, 1);
    },
    // A loud yellow burst with an exclamation mark.
    sensation: (context) => {
        context.drawImage(drawRows(BURST, { '#': INK, a: '#f2942e', b: '#ffd05e', c: '#c8692a', r: '#af3b26' }), 0, 0);
    },
    // An unfolded map: green land, water, and red rings where the ground shook.
    day_map: (context) => {
        page(context, 0, 1, 17, 15);
        fill(context, '#6fa2b8', 2, 3, 13, 11);
        fill(context, '#7cae78', 2, 3, 6, 5);
        fill(context, '#7cae78', 2, 8, 4, 3);
        fill(context, '#7cae78', 9, 6, 6, 8);
        fill(context, '#7cae78', 8, 9, 1, 4);
        fill(context, '#5b8058', 2, 11, 3, 1);
        fill(context, '#5b8058', 10, 13, 5, 1);
        // The folds.
        for (const x of [6, 11]) fill(context, 'rgb(26 25 24 / 0.28)', x, 2, 1, 13);
        fill(context, 'rgb(255 255 255 / 0.35)', 7, 2, 1, 13);
        fill(context, 'rgb(255 255 255 / 0.35)', 12, 2, 1, 13);
        const ring = '#af3b26';
        fill(context, ring, 9, 6, 3, 1);
        fill(context, ring, 9, 12, 3, 1);
        fill(context, ring, 7, 8, 1, 3);
        fill(context, ring, 13, 8, 1, 3);
        pixels(context, ring, [[8, 7], [12, 7], [8, 11], [12, 11], [10, 9], [9, 9], [11, 9], [10, 8], [10, 10]]);
    },
};

const isEvent = (type: GoodsType): type is EventType => type in BOX_ART;

/** The barcode that the scanner leaves, so scanned goods are known at a glance. */
const drawBarcode = (context: Context, right: number, bottom: number) => {
    plate(context, '#eafff8', right - 9, bottom - 7, 9, 7);
    fill(context, '#57bfad', right - 8, bottom - 6, 7, 1);
    for (const x of [7, 5, 4, 2]) fill(context, '#1f4946', right - x, bottom - 5, 1, 4);
};

const drawOne = (type: GoodsType): HTMLCanvasElement => {
    if (isEvent(type)) return drawRows(BOX_ART[type].rows, BOX_ART[type].palette);
    const { canvas, context } = createCanvas(17, 17);
    PRODUCT_ART[type](context);
    return canvas;
};

/**
 * Columns and rows that the small picture on a pack or a sign leaves out. The rest stays pixel by pixel, so it is the same thing
 * at a glance. At most 13 columns and 13 rows are left.
 */
const LEFT_OUT: Record<GoodsType, { columns: readonly number[]; rows: readonly number[] }> = {
    edit: { columns: [3, 10], rows: [3, 9] },
    big_edit: { columns: [3, 10], rows: [3, 5, 6, 9] },
    new_article: { columns: [3, 11], rows: [3, 11] },
    hot_topic: { columns: [2, 12], rows: [2, 9] },
    ai_news: { columns: [0, 4, 12, 16], rows: [0, 4, 12, 16] },
    ai_release: { columns: [2, 5, 11, 14], rows: [2, 5, 11, 14] },
    earthquake: { columns: [2, 12], rows: [2, 12] },
    rocket_launch: { columns: [2, 4, 12, 14], rows: [3, 8, 9, 13] },
    digest: { columns: [2, 3, 12, 13], rows: [2, 5, 7, 14] },
    checked_article: { columns: [2, 3, 4, 16], rows: [3, 5, 6, 16] },
    report: { columns: [2, 6, 10, 14], rows: [0, 4, 6, 15] },
    exclusive: { columns: [1, 4, 12, 15], rows: [1, 2, 9, 15] },
    front_page: { columns: [3, 8, 11, 13], rows: [3, 5, 8, 13] },
    sensation: { columns: [3, 5, 11, 13], rows: [3, 5, 11, 13] },
    day_map: { columns: [3, 5, 13, 14], rows: [0, 3, 5, 16] },
};

/** The same picture without some of its columns and rows. */
const shrink = (picture: HTMLCanvasElement, { columns, rows }: (typeof LEFT_OUT)[GoodsType]): HTMLCanvasElement => {
    const keep = (length: number, out: readonly number[]) => Array.from({ length }, (_, index) => index).filter((index) => !out.includes(index));
    const xs = keep(picture.width, columns);
    const ys = keep(picture.height, rows);
    const { canvas, context } = createCanvas(xs.length, ys.length);
    ys.forEach((y, to) => xs.forEach((x, at) => context.drawImage(picture, x, y, 1, 1, at, to, 1, 1)));
    return canvas;
};

/** Ten of one kind in a carton. What is inside is on its side, so a pack of reports is never mixed up with another one. */
const drawPack = (type: GoodsType): HTMLCanvasElement => {
    const pack = drawRows(PACK_ART.rows, PACK_ART.palette);
    const small = drawSmallGoods(type);
    pack.getContext('2d')!.drawImage(small, PACK_PICTURE.x - Math.floor(small.width / 2), PACK_PICTURE.y - Math.floor(small.height / 2));
    return pack;
};

/** A picture of a box or a product that fits a sign, at most 13×13. */
export const drawSmallGoods = (type: GoodsType): HTMLCanvasElement => shrink(drawOne(type), LEFT_OUT[type]);

/** One box, product or pack as it is seen everywhere: on a line, on a shelf, in the truck and in a window. */
export const drawGoods = ({ type, scanned, packed }: Goods): HTMLCanvasElement => {
    const picture = packed ? drawPack(type) : drawOne(type);
    if (scanned) drawBarcode(picture.getContext('2d')!, packed ? 9 : picture.width, picture.height);
    return picture;
};

/** A name for goods of one kind, without spaces. */
export const goodsKey = ({ type, scanned, packed }: Goods): string => `${type}${scanned ? '-scanned' : ''}${packed ? '-pack' : ''}`;

/** Every kind of goods is drawn once for a scene. */
export class GoodsTextures {
    private readonly cache = new TextureCache();

    get = (goods: Goods) => this.cache.get(goodsKey(goods), () => drawGoods(goods));
    clear = () => this.cache.clear();
}
