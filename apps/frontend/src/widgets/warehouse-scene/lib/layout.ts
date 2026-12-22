/** Where things stand in the warehouse, in art pixels. Based on docs/design.pdf, with a shelf for every type. */
export const SHELF = { width: 118, height: 78, perRow: 5, rows: 2 };
export const SHELF_PLACES = [
    { x: 8, y: 34 },
    { x: 132, y: 34 },
    { x: 256, y: 34 },
    { x: 8, y: 120 },
    { x: 132, y: 120 },
    { x: 256, y: 120 },
] as const;
export const SAFE = { x: 8, y: 206, width: 118, height: 78 };
/** Middle of a place in the safe, from its top left corner. */
export const safeBox = (index: number) => ({ x: 22 + index * 37, y: 46 });
export const MARKET = { x: 132, y: 206, width: 118, height: 78 };
export const YARD_WIDTH = 384;
/** Boxes from the factory arrive here. */
export const INTAKE = { y: 304, width: 310, height: 23 };
export const TRUCK = { x: 414, y: 58, width: 188, height: 84 };
/** The inside of the trailer: places for boxes from the bottom left. */
export const TRAILER = { x: 424, y: 126, perRow: 6, rows: 3, stepX: 20, stepY: 17 };
export const TRUCK_SIGN = { x: 414, y: 34 };
