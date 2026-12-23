import { createCanvas, drawPatch, fill, SHADOW, type Context } from '@/shared/lib/pixi/pixel-art';
import { createRandom } from '@/shared/lib/random';
import { drawDrift, drawGifts, drawNewYearTree, SNOW } from '@/shared/lib/season/winter-art';
import { MARKET, TRUCK, type WarehouseLayout } from './layout';

/** The striped edge between the building and the road. */
export const EDGE = 9;
/** The road is under the open sky. It goes to the right and to the bottom from this point. */
export const roadStart = ({ isTall, indoor }: WarehouseLayout) => (isTall ? { x: 0, y: indoor.height + EDGE } : { x: indoor.width + EDGE, y: 0 });
/** On the wall above the rack. */
export const wallGarland = ({ rack, indoor }: WarehouseLayout) => ({ x: 0, y: rack.y - 11, width: indoor.width });

/** Snow on the road: a bank on each side and a little dust between them. White text is written on the middle, so it stays dark. */
export const drawSnowyRoad = (context: Context, width: number, height: number, layout: WarehouseLayout) => {
    const { isTall, truck, truckSign, market, freeY } = layout;
    const { x: roadX, y: roadY } = roadStart(layout);
    const random = createRandom(77);
    context.save();
    context.beginPath();
    context.rect(roadX, roadY, width - roadX, height - roadY);
    context.clip();
    // On a phone the buttons are to the right of the truck.
    const right = isTall ? width : market.x + MARKET.width + 10;
    const way = { top: truck.y + 30, bottom: truck.y + TRUCK.height + 2 };
    for (let i = 0; i < (width * height) / 700; i++) {
        const half = 6 + Math.floor(random() * 16);
        const x = roadX + Math.floor(random() * (width - roadX));
        const y = Math.floor(random() * height);
        const isOnWay = y + half * 0.55 > way.top && y - half * 0.55 < way.bottom;
        if (isOnWay || (x - half < right && y + half * 0.55 > truckSign.y && y - half * 0.55 < freeY)) continue;
        drawPatch(context, i % 3 ? SNOW.main : '#c7d5e3', x, y, half, random);
    }
    for (let i = 0; i < ((width - roadX) * height) / 160; i++) {
        fill(context, 'rgb(219 230 241 / 0.4)', roadX + Math.floor(random() * (width - roadX)), Math.floor(random() * height), 1, 1);
    }
    for (const y of [truck.y + 74, truck.y + 79]) {
        for (let x = truck.x; x < width; x++) if (random() > 0.3) fill(context, 'rgb(20 22 30 / 0.4)', x, y, 1, 2);
    }
    // A bank along the wall of the warehouse.
    let wide = 7;
    for (let along = 0; along < (isTall ? width : height); along++) {
        if (random() > 0.6) wide = Math.max(3, Math.min(12, wide + (random() > 0.5 ? 1 : -1)));
        if (isTall) {
            fill(context, SNOW.light, along, roadY, 1, wide);
            fill(context, SNOW.dark, along, roadY + wide, 1, 2);
        } else {
            fill(context, SNOW.light, roadX, along, wide, 1);
            fill(context, SNOW.dark, roadX + wide, along, 2, 1);
        }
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
