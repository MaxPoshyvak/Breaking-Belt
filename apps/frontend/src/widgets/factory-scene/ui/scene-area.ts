import type { CSSProperties } from 'react';

/** A place in the scene, in art pixels. */
export const sceneArea = (left: number, top: number, width: number, height: number): CSSProperties => ({
    left: `calc(var(--u) * ${left})`,
    top: `calc(var(--u) * ${top})`,
    width: `calc(var(--u) * ${width})`,
    height: `calc(var(--u) * ${height})`,
});
