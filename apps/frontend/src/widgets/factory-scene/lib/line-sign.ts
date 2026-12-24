import type { FilterType } from '@my-app/types';
import { drawSmallGoods } from '@/entities/belt-event';
import { createCanvas, drawShort, drawSignPlate, drawText, fill, SIGN_HEIGHT, YELLOW } from '@/shared/lib/pixi/pixel-art';

/** What stands on the sign of a line when a name would not do. */
export interface SignPictures {
    types: readonly FilterType[];
    /** Words of the filter. Empty when it has none. */
    words: string;
}

const PLATE = '#31312f';
const EDGE = 5;
/** From the number of the line to what stands after it, with a thin line between them. */
const AFTER_NUMBER = 7;
const PICTURE_GAP = 1;
/** Shorter than this, words would be only an ellipsis. */
const MIN_WORDS = 20;

const widthOf = (parts: readonly HTMLCanvasElement[]) => parts.reduce((sum, { width }) => sum + width + PICTURE_GAP, -PICTURE_GAP);

/** As many boxes as fit, `+2` for the others, and the words. */
const drawPictures = ({ types, words }: SignPictures, font: string, room: number): HTMLCanvasElement[] => {
    const boxes = types.map(drawSmallGoods);
    const left = room - widthOf(boxes) - PICTURE_GAP;
    if (words && left >= MIN_WORDS) return [...boxes, drawShort(` ${words}`, font, left, YELLOW)];
    for (let shown = boxes.length; shown > 0; shown--) {
        const others = boxes.length - shown;
        // The arm does not take all of these boxes, so the dots say that there are also words.
        const tail = `${others > 0 ? `+${others}` : ''}${words ? '…' : ''}`;
        const parts = tail ? [...boxes.slice(0, shown), drawText(tail, font, YELLOW)] : boxes;
        if (widthOf(parts) <= room || shown === 1) return parts;
    }
    return boxes;
};

/** The number of a line and what its arm takes: a name, or pictures of the boxes when there are several. */
export const drawLineSign = (
    position: number,
    label: string,
    pictures: SignPictures | null,
    font: string,
    maxWidth: number,
): HTMLCanvasElement => {
    const number = drawText(String(position), font);
    const start = EDGE + number.width + AFTER_NUMBER;
    const room = maxWidth - start - EDGE;

    const parts = pictures ? drawPictures(pictures, font, room) : [drawShort(label, font, room)];
    const { canvas, context } = createCanvas(start + widthOf(parts) + EDGE, SIGN_HEIGHT);
    drawSignPlate(context, PLATE, canvas.width, canvas.height);
    context.drawImage(number, EDGE + 1, 2);
    fill(context, '#6b6a63', EDGE + number.width + 3, 4, 1, SIGN_HEIGHT - 8);
    let x = start;
    for (const part of parts) {
        context.drawImage(part, x, Math.floor((SIGN_HEIGHT - part.height) / 2));
        x += part.width + PICTURE_GAP;
    }
    return canvas;
};
