/** Where things stand in the warehouse, in art pixels. Goods are kept on the left and sold on the right. */
export const YARD_WIDTH = 384;

/** One rack with a bay for every type of goods. */
export const RACK = { x: 8, y: 36, columns: 3, height: 175 };
export const BAY = { width: 122, label: 14, perRow: 5 };
/** Six tall bays with two shelves, or up to fifteen low ones with one shelf when there are also products or rare boxes. */
export const WIDE_BAYS = 6;
export const LOW_BAYS = 15;
export const bayRows = (bays: number): number => (bays > WIDE_BAYS ? 1 : 2);
export const bayHeight = (bays: number): number => (bays > WIDE_BAYS ? 35 : 87);
export const bayBoxes = (bays: number): number => BAY.perRow * bayRows(bays);
export const bayAt = (index: number, bays: number) => ({
    x: RACK.x + (index % RACK.columns) * BAY.width,
    y: RACK.y + Math.floor(index / RACK.columns) * bayHeight(bays),
});
/** Middle of a box, from the top left corner of its bay. */
export const boxInBay = (index: number, bays: number) => ({
    x: 17 + (index % BAY.perRow) * 22,
    y: BAY.label + (bayRows(bays) === 1 ? 8 : index < BAY.perRow ? 21 : 56),
});

/** Small things on the floor. The sign of each one stands under it. */
export const SAFE = { x: 18, y: 236, width: 42, height: 42 };
export const WORKBENCH = { x: 78, y: 240, width: 72, height: 38 };
/** A stand with the newest pictures of the museum. */
export const STAND = { x: 166, y: 233, width: 54, height: 45, frames: 2 };
/** Boxes from the factory arrive here. */
export const INTAKE = { y: 306, width: 330, height: 23 };

/** Takes boxes from the end of the belt and sends them up. */
export const SORTER = { x: 326, y: 286, width: 42, height: 46 };
export const PIPE = { x: 375, width: 8, top: 40, bottom: 308 };

export const SALES_X = 414;
export const TRUCK = { x: SALES_X, y: 58, width: 188, height: 84 };
/** The inside of the trailer: places for boxes from the bottom left. */
export const TRAILER = { x: 424, y: 126, perRow: 6, rows: 3, stepX: 20, stepY: 17 };
export const TRUCK_SIGN = { x: SALES_X, y: 34 };
export const TRUCK_BUTTONS_Y = 148;

export const MARKET = { x: SALES_X, width: 188, height: 72, places: 8 };
/** The buttons of the truck, in CSS pixels. They do not shrink with the picture, so what is under them moves. */
const TRUCK_BUTTONS_PX = 116;
export const marketY = (unit: number): number => TRUCK_BUTTONS_Y + Math.ceil(TRUCK_BUTTONS_PX / unit);
/** Middle of a box on the counter, from the top left corner of the market. */
export const boxOnCounter = (index: number) => ({ x: 20 + index * 21, y: 43 });

/** The second truck stands under the buttons of the market, with its signs on the right. */
export const VAN = { x: SALES_X, width: 84, height: 40 };
export const VAN_SIGNS = { x: SALES_X + VAN.width + 8, top: 2, gap: 18 };
/** One row of buttons and the space around it, in CSS pixels. */
const MARKET_BUTTONS_PX = 52;
export const vanY = (unit: number): number => marketY(unit) + MARKET.height + 5 + Math.ceil(MARKET_BUTTONS_PX / unit);
/** Under the belt from the factory. */
export const NOTE_Y = INTAKE.y + INTAKE.height + 6;
