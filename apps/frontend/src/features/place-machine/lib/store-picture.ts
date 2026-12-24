import type { Goods } from '@my-app/engine';
import { drawGoods } from '@/entities/belt-event';
import { createCanvas, fill, INK, type Context } from '@/shared/lib/pixi/pixel-art';

const PER_ROW = 5;
const STEP = 19;
const POST = 4;
const ROW = 24;

/** The narrowest rack, in art pixels, together with the outline. */
export const STORE_WIDTH = PER_ROW * STEP + POST * 2 + 1;
export const storeHeight = (places: number) => Math.ceil(places / PER_ROW) * ROW + 1;

const drawPost = (context: Context, x: number, height: number) => {
    fill(context, '#3d5471', x, 0, 3, height);
    fill(context, '#5a7ba3', x, 0, 1, height);
    for (let y = 4; y < height; y += 6) fill(context, '#22303f', x + 1, y, 1, 2);
};

/** What lies inside a machine, on the same shelves as in the warehouse. A free place shows a shade of what it waits for. */
export const drawStore = (goods: Goods, count: number, places: number, width: number): HTMLCanvasElement => {
    const height = storeHeight(places);
    // In a wide rack the things stand further apart.
    const step = (width - POST * 2 - 1) / PER_ROW;
    const { canvas, context } = createCanvas(width, height);
    fill(context, INK, 0, 0, width, height);
    fill(context, '#26262b', POST, 0, width - POST * 2, height - 1);
    const picture = drawGoods(goods);
    for (let row = 0; row * PER_ROW < places; row++) {
        const board = (row + 1) * ROW - 4;
        fill(context, '#1d1d21', POST, board - ROW + 4, width - POST * 2, 2);
        fill(context, '#ffb04d', POST, board, width - POST * 2, 1);
        fill(context, '#dd8630', POST, board + 1, width - POST * 2, 2);
        fill(context, '#7e4614', POST, board + 3, width - POST * 2, 1);
        for (let column = 0; column < PER_ROW && row * PER_ROW + column < places; column++) {
            context.globalAlpha = row * PER_ROW + column < count ? 1 : 0.14;
            const x = POST + Math.floor(column * step + (step - picture.width) / 2) + 1;
            context.drawImage(picture, x, board - picture.height);
            context.globalAlpha = 1;
        }
    }
    drawPost(context, 1, height - 1);
    drawPost(context, width - POST, height - 1);
    return canvas;
};
