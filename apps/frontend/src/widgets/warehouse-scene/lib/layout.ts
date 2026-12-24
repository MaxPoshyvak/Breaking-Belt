import { USUAL_UNIT, type Viewport } from '@/shared/lib/pixi/viewport';

/**
 * Where things stand in the warehouse, in art pixels. On a wide screen goods are kept on the left and sold on the right,
 * on a phone held upright they are kept at the top and sold below.
 */

interface Point {
    x: number;
    y: number;
}
interface Area extends Point {
    width: number;
}

/** One rack with a bay for every type of goods. */
export const BAY = { width: 122, label: 14, perRow: 5 };
/** Up to six tall bays with two shelves, or many low ones with one shelf when there are also products or rare boxes. */
export const WIDE_BAYS = 6;
export const bayRows = (bays: number): number => (bays > WIDE_BAYS ? 1 : 2);
export const bayHeight = (bays: number): number => (bays > WIDE_BAYS ? 35 : 87);
export const bayBoxes = (bays: number): number => BAY.perRow * bayRows(bays);
export const bayAt = (index: number, bays: number, { rack }: Pick<WarehouseLayout, 'rack'>) => ({
    x: rack.x + (index % rack.columns) * BAY.width,
    y: rack.y + Math.floor(index / rack.columns) * bayHeight(bays),
});
/** Middle of a box, from the top left corner of its bay. */
export const boxInBay = (index: number, bays: number) => ({
    x: 17 + (index % BAY.perRow) * 22,
    y: BAY.label + (bayRows(bays) === 1 ? 8 : index < BAY.perRow ? 21 : 56),
});

/** Small things on the floor. The sign of each one stands under it. */
export const SAFE = { width: 42, height: 42 };
export const WORKBENCH = { width: 72, height: 38 };
/** A stand with the newest pictures of the museum. */
export const STAND = { width: 54, height: 45, frames: 2 };
/** Boxes from the factory arrive on this belt. */
export const INTAKE_HEIGHT = 23;
/** Takes boxes from the end of the belt and sends them up. */
export const SORTER = { width: 42, height: 46 };
export const PIPE_WIDTH = 8;

export const TRUCK = { width: 188, height: 84 };
/** The inside of the trailer: places for boxes from the bottom left, counted from the corner of the truck. */
export const TRAILER = { x: 10, y: 68, perRow: 6, rows: 3, stepX: 20, stepY: 17 };
export const MARKET = { width: 188, height: 72, places: 8 };
/** Middle of a box on the counter, from the top left corner of the market. */
export const boxOnCounter = (index: number) => ({ x: 20 + index * 21, y: 43 });
/** The second truck, with its signs on the right. */
export const VAN = { width: 84, height: 40 };
export const VAN_SIGNS = { left: VAN.width + 8, top: 2, gap: 18 };

export interface WarehouseLayout {
    /** The road is under the building and not to the right of it. */
    isTall: boolean;
    /** There is room for barrels and crates on the lower floor. */
    isFloorEmpty: boolean;
    /** The building ends here, and the road begins. */
    indoor: { width: number; height: number };
    rack: Point & { columns: number; height: number };
    /** Places in the rack when the bays are low. */
    lowBays: number;
    safe: Point;
    workbench: Point;
    stand: Point;
    forklift: Point;
    tree: Point;
    /** The mouse runs here. */
    mouseY: number;
    intake: { y: number; width: number };
    /** A box rides this far in the factory before it is seen here. */
    lineWay: number;
    sorter: Point;
    pipe: { x: number; top: number; bottom: number };
    truck: Point;
    truckSign: Point;
    market: Point;
    van: Point;
    /** Under this line there are no buttons and no text on the road any more. */
    freeY: number;
    /** Things of the interface. Their text does not shrink with the picture, so what is under them moves. */
    amount: Area;
    truckButtons: Area;
    marketButtons: Area;
    note: Area;
    /** Everything fits in this height. */
    height: number;
}

const YARD_WIDTH = 384;
const SALES_X = 414;
const RACK = { x: 8, y: 36 };
const TRUCK_BUTTONS_Y = 148;
/** Heights of the buttons and the space around them, in CSS pixels. */
const BUTTONS_PX = { amount: 44, truck: 116, market: 52 };
/** On a phone and in a small window the texts of the buttons take two lines. */
const LOW_BUTTONS_PX = { ...BUTTONS_PX, market: 66 };
/** Width of the column of buttons on a wide screen, in CSS pixels. */
const BUTTONS_WIDTH_PX = { screen: 320, small: 400 };

const wideLayout = ({ width, height, unit, phone }: Viewport): WarehouseLayout => {
    const toArt = (px: number) => Math.ceil(px / unit);
    const isPhone = phone !== null;
    // In a small window the picture is small too, but the buttons keep their size.
    const isSmall = isPhone || unit < USUAL_UNIT;
    const px = isSmall ? LOW_BUTTONS_PX : BUTTONS_PX;
    // The buttons over the floor of the warehouse are bigger there, so the things on it stand lower.
    const down = isSmall ? Math.max(0, toArt(px.amount) - 19) : 0;
    const market = { x: SALES_X, y: TRUCK_BUTTONS_Y + toArt(px.truck) };
    const buttonsY = market.y + MARKET.height + 5;
    const van = { x: SALES_X, y: buttonsY + toArt(px.market) };
    const wanted = Math.max(MARKET.width, BUTTONS_WIDTH_PX[isSmall ? 'small' : 'screen'] / unit);
    const buttons = { x: SALES_X, width: isSmall ? Math.min(wanted, width - SALES_X - 8) : wanted };
    const intake = { y: 306 + down, width: 330 };
    return {
        isTall: false,
        isFloorEmpty: !isPhone,
        indoor: { width: YARD_WIDTH, height },
        rack: { ...RACK, columns: 3, height: 175 },
        lowBays: 15,
        safe: { x: 18, y: 236 + down },
        workbench: { x: 78, y: 240 + down },
        stand: { x: 166, y: 233 + down },
        forklift: { x: 280, y: 238 + down },
        tree: { x: 223, y: 230 + down },
        mouseY: 222 + down,
        intake,
        lineWay: 480,
        sorter: { x: 326, y: 286 + down },
        pipe: { x: 375, top: 40, bottom: 308 + down },
        truck: { x: SALES_X, y: 58 },
        truckSign: { x: SALES_X, y: 34 },
        market,
        van,
        freeY: 350,
        amount: { x: 8, y: 214, width: YARD_WIDTH - 16 },
        truckButtons: { ...buttons, y: TRUCK_BUTTONS_Y },
        marketButtons: { ...buttons, y: buttonsY },
        note: { x: 8, y: intake.y + INTAKE_HEIGHT + 6, width: YARD_WIDTH - 16 },
        height: van.y + VAN.height + 12,
    };
};

/** The same for a phone, in CSS pixels. `side`: the buttons to the right of the truck or of the market. */
const TALL_PX = { amount: 44, truckSide: 104, send: 44, marketSide: 98, note: 44, tabs: 56 };

const tallLayout = ({ width, unit }: Viewport): WarehouseLayout => {
    const toArt = (px: number) => Math.ceil(px / unit);
    const rack = { ...RACK, columns: 2, height: 280 };
    const pipe = { x: rack.x + BAY.width * rack.columns + 3, top: 40, bottom: 344 };
    // Things on the floor stand one under another in the column to the right of the pipe.
    const middle = Math.floor((pipe.x + PIPE_WIDTH + width) / 2) + 1;
    const inColumn = (thing: { width: number }, y: number) => ({ x: middle - Math.floor(thing.width / 2), y });
    const amountY = 368;
    const roadY = amountY + toArt(TALL_PX.amount);
    const truckSign = { x: 8, y: roadY + 12 };
    const truck = { x: 8, y: truckSign.y + 19 };
    const side = { x: truck.x + TRUCK.width + 8, width: width - truck.x - TRUCK.width - 16 };
    const market = { x: 8, y: truckSign.y + Math.max(truck.y - truckSign.y + TRUCK.height, toArt(TALL_PX.truckSide)) + toArt(TALL_PX.send) + 12 };
    const van = { x: 8, y: market.y + Math.max(MARKET.height, toArt(TALL_PX.marketSide)) + 10 };
    const noteY = van.y + VAN.height + 10;
    const height = noteY + toArt(TALL_PX.note + TALL_PX.tabs) + 4;
    return {
        isTall: true,
        isFloorEmpty: false,
        indoor: { width, height: roadY },
        rack,
        lowBays: 16,
        safe: inColumn(SAFE, 68),
        workbench: inColumn(WORKBENCH, 142),
        stand: inColumn(STAND, 213),
        forklift: inColumn({ width: 78 }, 298),
        tree: inColumn({ width: 58 }, 292),
        mouseY: rack.y + rack.height + 11,
        intake: { y: 342, width: 210 },
        lineWay: 240,
        sorter: { x: 206, y: 322 },
        pipe,
        truck,
        truckSign,
        market,
        van,
        freeY: height,
        amount: { x: 8, y: amountY, width: width - 16 },
        truckButtons: { x: 8, y: truckSign.y, width: width - 16 },
        marketButtons: { ...side, y: market.y },
        note: { x: 8, y: noteY, width: width - 16 },
        height,
    };
};

export const warehouseLayout = (viewport: Viewport): WarehouseLayout =>
    viewport.phone === 'portrait' ? tallLayout(viewport) : wideLayout(viewport);
