import { createCanvas, drawPatch, fill, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';
import { createRandom } from '@/shared/lib/random';
import { drawDrift, drawGifts, drawNewYearTree, SNOW } from '@/shared/lib/season/winter-art';
import { MARKET, RACK, SALES_X, TRUCK, TRUCK_SIGN, YARD_WIDTH } from './layout';

/** The road goes under the open sky from here on. */
export const ROAD_X = YARD_WIDTH + 9;
/** On the wall above the rack. */
export const WALL_GARLAND = { x: 0, y: RACK.y - 11, width: YARD_WIDTH };
export const FLOOR_TREE = { x: 223, y: 230 };

/** Under this line there are no buttons and no text any more. */
const FREE_Y = 350;

/** Snow on the road: a bank on each side and a little dust between them. White text is written on the middle, so it stays dark. */
export const drawSnowyRoad = (context: Context, width: number, height: number) => {
    const random = createRandom(77);
    context.save();
    context.beginPath();
    context.rect(ROAD_X, 0, width - ROAD_X, height);
    context.clip();
    const right = SALES_X + MARKET.width + 10;
    const way = { top: TRUCK.y + 30, bottom: TRUCK.y + TRUCK.height + 2 };
    for (let i = 0; i < (width * height) / 700; i++) {
        const half = 6 + Math.floor(random() * 16);
        const x = ROAD_X + Math.floor(random() * (width - ROAD_X));
        const y = Math.floor(random() * height);
        const isOnWay = y + half * 0.55 > way.top && y - half * 0.55 < way.bottom;
        if (isOnWay || (x - half < right && y + half * 0.55 > TRUCK_SIGN.y && y - half * 0.55 < FREE_Y)) continue;
        drawPatch(context, i % 3 ? SNOW.main : '#c7d5e3', x, y, half, random);
    }
    for (let i = 0; i < ((width - ROAD_X) * height) / 160; i++) {
        fill(context, 'rgb(219 230 241 / 0.4)', ROAD_X + Math.floor(random() * (width - ROAD_X)), Math.floor(random() * height), 1, 1);
    }
    for (const y of [TRUCK.y + 74, TRUCK.y + 79]) {
        for (let x = TRUCK.x; x < width; x++) if (random() > 0.3) fill(context, 'rgb(20 22 30 / 0.4)', x, y, 1, 2);
    }
    // A bank along the wall of the warehouse.
    let wide = 7;
    for (let y = 0; y < height; y++) {
        if (random() > 0.6) wide = Math.max(3, Math.min(12, wide + (random() > 0.5 ? 1 : -1)));
        fill(context, SNOW.light, ROAD_X, y, wide, 1);
        fill(context, SNOW.dark, ROAD_X + wide, y, 2, 1);
    }
    context.restore();
};

/** Snow that lies on a flat top, `RISE` pixels above it. */
export const RISE = 5;
const drawCap = (width: number, seed: number) => {
    const { canvas, context } = createCanvas(width, RISE + 1);
    drawDrift(context, 0, RISE, width, 4, seed);
    return canvas;
};
export const drawMarketSnow = () => drawCap(MARKET.width, 21);
/** The trailer and the cab. `x` and `y` are counted from the corner of the truck. */
export const TRUCK_SNOW = [
    { x: 1, y: 1, width: 131, seed: 8 },
    { x: 144, y: 21, width: 36, seed: 30 },
] as const;
export const drawTruckSnow = (part: (typeof TRUCK_SNOW)[number]) => drawCap(part.width, part.seed);

/** The tree inside, with gifts around it. */
export const drawFloorTree = (isLit: boolean): HTMLCanvasElement => {
    const { canvas, context } = createCanvas(58, 56);
    fill(context, SHADOW, 12, 45, 34, 4);
    context.drawImage(drawNewYearTree(0, isLit, false), 6, 0);
    context.drawImage(drawGifts(0), 28, 36);
    context.drawImage(drawGifts(2), 0, 9, 12, 9, 2, 43, 12, 9);
    return canvas;
};
