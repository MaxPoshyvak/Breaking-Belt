import { createCanvas, drawRows, INK } from '@/shared/lib/pixi/pixel-art';
import { SNOW } from '@/shared/lib/season/winter-art';

const HAT_ROWS = [
    '....####.....',
    '..##rrrr##...',
    '.#lrrrrr#w#..',
    '.#lrrrrd##...',
    '#wwwwwwww#...',
    '.########....',
];
/** How far the hat is above the picture of the cat. */
export const HAT_RISE = 3;
/** The cat in a red hat. The picture is `HAT_RISE` higher than without it. */
export const withHat = (cat: HTMLCanvasElement): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(cat.width, cat.height + HAT_RISE);
    context.drawImage(cat, 0, HAT_RISE);
    const hat = drawRows(HAT_ROWS, { '#': INK, r: '#c23b34', l: '#e2675a', d: '#8c2f2a', w: SNOW.light });
    context.drawImage(hat, 0, 0);
    return canvas;
};
