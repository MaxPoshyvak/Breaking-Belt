import type { Goods } from '@my-app/engine';
import type { MachineKind } from '@my-app/types';
import { drawGoods, drawLineBeltTile, drawLineRails, LINE_BELT_HEIGHT, LINE_BELT_WITH_RAILS } from '@/entities/belt-event';
import {
    ANTENNA,
    BEAM,
    COMBINER_ART,
    drawBeam,
    drawCombiner,
    drawGears,
    drawHopper,
    drawNotifier,
    drawPacker,
    drawPress,
    drawScanner,
    drawWaves,
    HOPPER,
    LAMP,
    MACHINE_RISE,
    PRESS,
} from '@/entities/factory';
import { LINE_GAP, MACHINE } from '@/shared/lib/pixi/machine-size';
import { createCanvas, drawPlanks, type Context } from '@/shared/lib/pixi/pixel-art';

/** In art pixels. */
export const PICTURE = { width: 190, height: 82 };
/** Left edge of the machine. */
const X = 54;
/** Center of the belt. The antenna of the notifier still fits above. */
const Y = 53;
/** The combiner is taller than the picture: the line above and the line below are seen only in part. */
const UPPER_Y = 3;

const box = (type: Goods['type'], extra: Partial<Goods> = {}): Goods => ({ type, scanned: false, packed: false, ...extra });

const putGoods = (context: Context, goods: Goods, x: number, y: number) => {
    const picture = drawGoods(goods);
    context.drawImage(picture, x - Math.floor(picture.width / 2), y - Math.floor(picture.height / 2));
};

const drawBelt = (context: Context, y: number) => {
    const top = y - Math.floor(LINE_BELT_WITH_RAILS / 2);
    drawLineRails(context, 0, top, PICTURE.width);
    const tile = drawLineBeltTile();
    for (let x = 0; x < PICTURE.width; x += tile.width) context.drawImage(tile, x, top + (LINE_BELT_WITH_RAILS - LINE_BELT_HEIGHT) / 2);
};

const drawBody = (context: Context, body: HTMLCanvasElement, y: number) => context.drawImage(body, X, y + MACHINE.top - MACHINE_RISE);

const DRAW: Record<MachineKind, (context: Context) => void> = {
    combiner: (context) => {
        const lowerY = UPPER_Y + LINE_GAP;
        drawBelt(context, UPPER_Y);
        drawBelt(context, lowerY);
        for (const x of [12, 36]) putGoods(context, box('edit'), x, UPPER_Y);
        drawBody(context, drawCombiner(LAMP.working), UPPER_Y);
        const top = UPPER_Y + MACHINE.top;
        putGoods(context, box('edit'), X + COMBINER_ART.icon, top + COMBINER_ART.rows[0]);
        putGoods(context, box('new_article'), X + COMBINER_ART.icon, top + COMBINER_ART.rows[1]);
        putGoods(context, box('checked_article'), X + COMBINER_ART.product.x, top + COMBINER_ART.product.y);
        context.drawImage(drawGears()[0]!, X + COMBINER_ART.gear.x, top + COMBINER_ART.gear.y);
    },
    packer: (context) => {
        drawBelt(context, Y);
        for (const x of [4, 23, 42]) putGoods(context, box('edit'), x, Y);
        putGoods(context, box('edit', { packed: true }), 134, Y);
        context.drawImage(drawPress(), X + PRESS.x, Y + MACHINE.top + PRESS.y);
        drawBody(context, drawPacker(LAMP.working), Y);
        context.drawImage(drawHopper(), X + HOPPER.x, Y + MACHINE.top + HOPPER.y);
    },
    scanner: (context) => {
        drawBelt(context, Y);
        for (const x of [14, X + Math.floor(MACHINE.width / 2)]) putGoods(context, box('new_article'), x, Y);
        putGoods(context, box('new_article', { scanned: true }), 134, Y);
        context.drawImage(drawBeam(), X + BEAM.x, Y + MACHINE.top + BEAM.y);
        drawBody(context, drawScanner(true), Y);
    },
    notifier: (context) => {
        drawBelt(context, Y);
        for (const x of [14, 134]) putGoods(context, box('ai_news'), x, Y);
        putGoods(context, box('hot_topic'), X + Math.floor(MACHINE.width / 2), Y);
        drawBody(context, drawNotifier(LAMP.working, true), Y);
        context.drawImage(drawWaves()[2]!, X + ANTENNA.x - 17, Y + MACHINE.top - MACHINE_RISE - 18);
    },
};

export const drawMachinePicture = (kind: MachineKind): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(PICTURE.width, PICTURE.height);
    // The edges of the floor are outside the picture.
    drawPlanks(context, -60, -1, PICTURE.width + 120, PICTURE.height + 2, 10);
    DRAW[kind](context);
    return canvas;
};
