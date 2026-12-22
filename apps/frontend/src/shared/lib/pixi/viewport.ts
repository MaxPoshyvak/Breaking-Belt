/** The scene is drawn for this size and then enlarged by a whole number. */
const BASE_WIDTH = 640;
const BASE_HEIGHT = 360;

export interface Viewport {
    /** Size of the scene in art pixels. It covers the whole window, so it can be larger than the base. */
    width: number;
    height: number;
    /** Size of one art pixel in CSS pixels. */
    unit: number;
}

/** One art pixel always covers a whole number of screen pixels, so nothing is blurred. */
export const fitViewport = (cssWidth: number, cssHeight: number, pixelRatio: number): Viewport => {
    const width = cssWidth * pixelRatio;
    const height = cssHeight * pixelRatio;
    const scale = Math.max(1, Math.floor(Math.min(width / BASE_WIDTH, height / BASE_HEIGHT)));
    return { width: Math.ceil(width / scale), height: Math.ceil(height / scale), unit: scale / pixelRatio };
};
