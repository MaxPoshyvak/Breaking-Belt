/** The scene is drawn for this size and then enlarged by a whole number. */
const BASE_WIDTH = 640;
const BASE_HEIGHT = 360;
/** Below these sizes of the window, in CSS pixels, the game is laid out for a phone. The first one is `sm` in Tailwind. */
const PHONE_WIDTH = 640;
const PHONE_HEIGHT = 480;
/** A phone held upright shows at least this many art pixels. Some report a few less than the 360 they really have. */
const UPRIGHT_WIDTH = 356;

/** With art pixels smaller than this, in CSS pixels, buttons next to the picture take more room in it than on a usual screen. */
export const USUAL_UNIT = 2;

export interface Viewport {
    /** Size of the scene in art pixels. It covers the whole window, so it can be larger than the base. */
    width: number;
    height: number;
    /** Size of one art pixel in CSS pixels. */
    unit: number;
    /** How a phone is held. Null on everything bigger. */
    phone: 'portrait' | 'landscape' | null;
}

const phoneOf = (cssWidth: number, cssHeight: number): Viewport['phone'] => {
    if (cssWidth < PHONE_WIDTH) return 'portrait';
    return cssHeight < PHONE_HEIGHT ? 'landscape' : null;
};

/** One art pixel always covers a whole number of screen pixels, so nothing is blurred. */
export const fitViewport = (cssWidth: number, cssHeight: number, pixelRatio: number): Viewport => {
    const width = cssWidth * pixelRatio;
    const height = cssHeight * pixelRatio;
    const phone = phoneOf(cssWidth, cssHeight);
    // The scenes of a phone scroll, so only the width has to fit.
    const fits = {
        portrait: width / UPRIGHT_WIDTH,
        landscape: width / BASE_WIDTH,
        none: Math.min(width / BASE_WIDTH, height / BASE_HEIGHT),
    };
    const scale = Math.max(1, Math.floor(fits[phone ?? 'none']));
    return { width: Math.ceil(width / scale), height: Math.ceil(height / scale), unit: scale / pixelRatio, phone };
};

/** Things stand in other places when this changes, so the scene has to be built again. */
export const layoutKey = ({ phone, width, unit }: Viewport): string => {
    if (phone === 'portrait') return `${width} ${unit}`;
    return phone === null && unit < USUAL_UNIT ? `small ${unit}` : String(phone);
};
