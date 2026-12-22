import type { MachineKind, MachinePlace } from '@my-app/types';
import { lineY, MACHINE, machineX } from './layout';

/** The area that takes a carried machine, in art pixels. */
export interface MoveTarget {
    place: MachinePlace;
    left: number;
    top: number;
    width: number;
    height: number;
}

/** It is enough to come this close. */
const NEAR = 10;

/**
 * Where to press to put the machine down. A combiner takes two lines, so two of its places can share a line. Then each
 * of them gets the half of that line which is closer to it.
 */
export const moveTargets = (kind: MachineKind, places: readonly MachinePlace[]): MoveTarget[] =>
    places.map((place) => {
        const isCombiner = kind === 'combiner';
        const lastLine = place.line + (isCombiner ? 1 : 0);
        const hasPlace = (line: number) => isCombiner && places.some((one) => one.line === line && one.slot === place.slot);
        const top = hasPlace(place.line - 1) ? lineY(place.line) : lineY(place.line) + MACHINE.top - NEAR;
        const bottom = hasPlace(place.line + 1) ? lineY(lastLine) : lineY(lastLine) + MACHINE.top + MACHINE.height + NEAR;
        return { place, left: machineX(place.slot) - NEAR, top, width: MACHINE.width + NEAR * 2, height: bottom - top };
    });
