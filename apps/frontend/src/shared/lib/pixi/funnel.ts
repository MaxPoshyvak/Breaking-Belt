import { fill, INK, plate, type Context } from './pixel-art';

/** The sieve of a filter, for a picture 48 pixels wide. */
export const drawFunnel = (context: Context) => {
    for (let row = 0; row < 11; row++) {
        const half = 17 - Math.round(row * 1.2);
        fill(context, INK, 24 - half - 1, 11 + row, half * 2 + 2, 1);
        fill(context, '#777b7b', 24 - half, 11 + row, half * 2, 1);
        fill(context, '#a9adac', 24 - half, 11 + row, 2, 1);
        fill(context, '#5a5e5d', 24 + half - 2, 11 + row, 2, 1);
    }
    plate(context, '#a9adac', 5, 9, 38, 4);
    plate(context, '#777b7b', 19, 21, 10, 5);
};
