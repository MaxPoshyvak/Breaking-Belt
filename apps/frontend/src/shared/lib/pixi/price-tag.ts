import { CREAM, createCanvas, drawText, fill, LABEL, plate, withOutline, YELLOW } from './pixel-art';

/** What the sign over a thing says. All texts are ready to draw. */
export interface PriceTag {
    name: string;
    price: string;
    /** How the price has grown, the first step is what the thing cost on the belt. Empty when nothing has changed it. */
    steps: { label: string; value: string }[];
}

const GREEN = '#8fd58a';
const PAD = 6;
const GAP = 8;
const ROW = LABEL.height + 1;

/** The name and the price, and under them what every machine has added. */
export const drawPriceTag = ({ name, price, steps }: PriceTag, fontFamily: string): HTMLCanvasElement => {
    const rows = [
        { left: drawText(name, fontFamily, CREAM), right: drawText(price, fontFamily, YELLOW) },
        ...steps.map(({ label, value }, index) => ({
            left: drawText(label, fontFamily, '#b9b2a0'),
            right: drawText(value, fontFamily, index === 0 ? CREAM : GREEN),
        })),
    ];
    const width = Math.max(...rows.map(({ left, right }) => left.width + GAP + right.width)) + PAD * 2 - 1;
    const height = rows.length * ROW + 3 + (steps.length > 0 ? 4 : 0);
    const { canvas, context } = createCanvas(width, height);
    plate(context, '#31312f', 0, 0, width, height);
    fill(context, 'rgb(255 255 255 / 0.15)', 1, 1, width - 2, 1);
    fill(context, 'rgb(0 0 0 / 0.25)', 1, height - 2, width - 2, 1);
    rows.forEach(({ left, right }, index) => {
        const y = 2 + index * ROW + (index > 0 ? 4 : 0);
        context.drawImage(left, PAD, y);
        context.drawImage(right, width - PAD + 1 - right.width, y);
    });
    if (steps.length > 0) fill(context, '#55554f', PAD, ROW + 3, width - PAD * 2, 1);
    return canvas;
};

/** The money that a machine has just added. It flies over the belt without a plate. */
export const drawGain = (text: string, fontFamily: string): HTMLCanvasElement => withOutline(drawText(text, fontFamily, GREEN));
