import { createRandom } from '@/shared/lib/random';
import { createCanvas, fill } from './pixel-art';

/** A pine without the outline and the shadow. `isSnowy`: snow lies on the ends of the branches. */
export const drawPineShape = (look: number, isSnowy = false): HTMLCanvasElement => {
    const [dark, middle, light] = look % 2 ? ['#24503c', '#336b4c', '#4f8d62'] : ['#2a5a40', '#3c7853', '#5b9b6c'];
    const { canvas, context } = createCanvas(30, 42);
    const random = createRandom(look * 31 + 7);
    fill(context, '#6b4528', 13, 34, 4, 8);
    fill(context, '#8a5c37', 13, 34, 1, 8);
    for (const [top, tall, wide] of [[19, 17, 13], [10, 15, 10], [1, 14, 7]] as const) {
        for (let row = 0; row < tall; row++) {
            // The branches hang down in steps.
            const half = Math.round((row / tall) * wide * (row % 4 === 3 ? 1 : 0.88));
            fill(context, middle!, 15 - half, top + row, half * 2, 1);
            fill(context, light!, 15 - half, top + row, Math.ceil(half * 0.5), 1);
            fill(context, dark!, 15 + Math.floor(half * 0.35), top + row, half - Math.floor(half * 0.35), 1);
            if (row > 4) fill(context, random() > 0.5 ? dark! : light!, 15 + Math.floor((random() - 0.6) * half), top + row, 2, 1);
            if (isSnowy && row > 1 && row % 4 !== 2) {
                fill(context, '#f4f8fc', 15 - half, top + row, Math.min(half, row % 4 === 3 ? 4 : 2), 1);
                fill(context, '#c3d3e4', 15 + half - (row % 4 === 3 ? 3 : 1), top + row, row % 4 === 3 ? 3 : 1, 1);
            }
        }
        fill(context, dark!, 15 - wide + 1, top + tall - 1, wide * 2 - 2, 1);
    }
    return canvas;
};
