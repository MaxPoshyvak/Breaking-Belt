import { drawGoods, drawLineBeltTile, drawLineRails, LINE_BELT_HEIGHT, LINE_BELT_WITH_RAILS } from '@/entities/belt-event';
import { drawScanner, MACHINE_RISE, SCAN_SCALE, UPGRADE_PICTURE } from '@/entities/factory';
import { drawFunnel } from '@/shared/lib/pixi/funnel';
import { createCanvas, drawPlanks } from '@/shared/lib/pixi/pixel-art';

const { width: WIDTH, height: HEIGHT } = UPGRADE_PICTURE;

const start = () => {
    const picture = createCanvas(WIDTH, HEIGHT);
    // Moved, not drawn from a negative place: that would leave gaps between the planks.
    picture.context.translate(-30, -1);
    drawPlanks(picture.context, 0, 0, WIDTH + 60, HEIGHT + 2, 10);
    picture.context.resetTransform();
    return picture;
};
const goods = (type: Parameters<typeof drawGoods>[0]['type']) => drawGoods({ type, scanned: false, packed: false });

/** The screen of the scanner with its scale, close up. */
export const drawSpeedPicture = (): HTMLCanvasElement => {
    const { canvas, context } = start();
    const top = 21;
    drawLineRails(context, 0, top, WIDTH);
    const tile = drawLineBeltTile();
    for (let x = 0; x < WIDTH; x += tile.width) context.drawImage(tile, x, top + (LINE_BELT_WITH_RAILS - LINE_BELT_HEIGHT) / 2);
    context.drawImage(drawScanner(false, Math.ceil(SCAN_SCALE * 0.7)), -5, 2 - MACHINE_RISE);
    return canvas;
};

/** A sieve with a product: a machine can be asked to take only products. */
export const drawFilterPicture = (): HTMLCanvasElement => {
    const { canvas, context } = start();
    context.drawImage(goods('edit'), 1, 1);
    context.drawImage(goods('digest'), 30, 0);
    drawFunnel(context);
    context.drawImage(goods('digest'), 15, 23);
    return canvas;
};
