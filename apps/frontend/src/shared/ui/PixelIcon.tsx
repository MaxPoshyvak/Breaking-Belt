import { ICON_PALETTE, PIXEL_ICONS, type PixelIconName } from './pixel-icons';

const SIZE = 13;

/** Pixels of one color that touch each other in a row are one rectangle. */
const runsOf = (name: PixelIconName) =>
    PIXEL_ICONS[name].flatMap((row, y) =>
        [...row.matchAll(/([^.])\1*/g)].map(({ 0: run, index }) => ({
            x: index,
            y,
            width: run.length,
            color: ICON_PALETTE[run[0] as keyof typeof ICON_PALETTE],
        })),
    );

interface Props {
    name: PixelIconName;
    /** The size has to be a multiple of 13 CSS pixels, so that the squares stay square. */
    className?: string;
}

/** A small picture for a button or a heading. The text next to it says what it is. */
export const PixelIcon = ({ name, className = 'size-6.5' }: Props) => (
    <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`} className={`shrink-0 ${className}`} shapeRendering="crispEdges">
        {runsOf(name).map(({ x, y, width, color }) => (
            <rect key={`${x} ${y}`} x={x} y={y} width={width} height={1} fill={color} />
        ))}
    </svg>
);
