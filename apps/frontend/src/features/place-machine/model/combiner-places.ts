import { placeProblem } from '@my-app/engine';
import type { FactoryState, MachinePlace } from '@my-app/types';

export interface CombinerPlace {
    /** The place on the upper line. */
    place: MachinePlace;
    /** The line it joins with the one that was pressed. */
    neighbour: number;
    isFree: boolean;
}

/** A combiner in the pressed place can join the line above or the line below. */
export const combinerPlaces = (factory: FactoryState, { line, slot }: MachinePlace): CombinerPlace[] =>
    [
        { neighbour: line - 1, place: { line: line - 1, slot } },
        { neighbour: line + 1, place: { line, slot } },
    ]
        .filter(({ neighbour }) => factory.lines.some(({ position }) => position === neighbour))
        .map((one) => ({ ...one, isFree: placeProblem(factory, 'combiner', one.place) === null }));
