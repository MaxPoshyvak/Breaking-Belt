import {
    PRODUCT_TYPES,
    type Combiner,
    type FactoryMachine,
    type FactoryState,
    type GoodsType,
    type MachineKind,
    type MachinePlace,
    type ProductType,
} from '@my-app/types';
import { RECIPES, type Recipe, type RecipePart } from './balance';
import { typesOf } from './filter';

export const isProduct = (type: GoodsType): type is ProductType => PRODUCT_TYPES.some((product) => product === type);

export const recipeOf = (product: ProductType): Recipe => RECIPES[product];

type Machines = Pick<FactoryState, 'machines'>;
type MachineShape = MachinePlace & { kind: MachineKind };

/** The places a machine takes. A combiner takes the same one on two lines. */
export const placesOf = ({ kind, line, slot }: MachineShape): MachinePlace[] =>
    kind === 'combiner' ? [{ line, slot }, { line: line + 1, slot }] : [{ line, slot }];

export const isSamePlace = (a: MachinePlace, b: MachinePlace): boolean => a.line === b.line && a.slot === b.slot;

const stands = (machine: MachineShape, line: number, slot: number): boolean =>
    machine.slot === slot && (machine.line === line || (machine.kind === 'combiner' && machine.line === line - 1));

/** The machine that stands in this place. A combiner is found from both of its lines. */
export const machineAt = ({ machines }: Machines, { line, slot }: MachinePlace): FactoryMachine | undefined =>
    machines.find((machine) => stands(machine, line, slot));

export const hasMachine = ({ machines }: Machines, kind: MachineKind, line: number): boolean =>
    machines.some((machine) => machine.kind === kind && machine.line === line);

/** The line that brings a part, by its number in the recipe. */
export const partLine = ({ line, isFlipped }: Pick<Combiner, 'line' | 'isFlipped'>, part: 0 | 1): number =>
    (part === 0) === isFlipped ? line + 1 : line;

/** Machines that can have a filter of their own. */
export type FilteredMachine = Extract<FactoryMachine, { kind: 'packer' | 'scanner' }>;
export const canFilter = (machine: FactoryMachine): machine is FilteredMachine => machine.kind === 'packer' || machine.kind === 'scanner';

/** Whether the filter of the machine lets this type in. Without a filter it takes everything. */
export const takes = ({ filter }: Pick<FilteredMachine, 'filter'>, type: GoodsType): boolean =>
    !filter || filter.types.includes(type) === (filter.mode === 'only');

/** The line on which the product leaves. */
export const outputLine = ({ line, isOutputUp }: Pick<Combiner, 'line' | 'isOutputUp'>): number => (isOutputUp ? line : line + 1);

/** Parts of the recipe with the line each of them comes from. */
export const partsOf = (combiner: Pick<Combiner, 'line' | 'isFlipped' | 'recipe'>): (RecipePart & { line: number })[] =>
    recipeOf(combiner.recipe).parts.map((part, index) => ({ ...part, line: partLine(combiner, index === 0 ? 0 : 1) }));

/** Why a part of a recipe does not come to the combiner. */
export interface PartProblem {
    type: GoodsType;
    /** The line that has to bring it. */
    line: number;
    /**
     * `filter`: the arm of the line does not catch it. `combiner`: no combiner further left makes it on this line.
     * `output`: such a combiner stands there, but sends it to its other line.
     * `packer` and `scanner`: this machine stands further left on the line and changes the part before it comes.
     */
    reason: 'filter' | 'combiner' | 'output' | 'packer' | 'scanner';
}

/** Looks at the lines and says what the combiner will not get. An empty list means the recipe works. */
export const partProblems = (
    { lines, machines }: Pick<FactoryState, 'lines' | 'machines'>,
    combiner: Pick<Combiner, 'line' | 'slot' | 'isFlipped' | 'recipe'>,
): PartProblem[] =>
    partsOf(combiner).flatMap(({ type, line }): PartProblem[] => {
        const maker = machines.find(
            (one) => one.kind === 'combiner' && one.recipe === type && outputLine(one) === line && one.slot < combiner.slot,
        );
        const filter = lines.find(({ position }) => position === line)?.filter;
        if (isProduct(type) ? !maker : !filter || !typesOf(filter).some((chosen) => chosen === type)) {
            // It has to be turned to the other line.
            const isTurnedAway = machines.some(
                (one) => one.kind === 'combiner' && one.recipe === type && one.slot < combiner.slot && (one.line === line || one.line + 1 === line),
            );
            return [{ type, line, reason: !isProduct(type) ? 'filter' : isTurnedAway ? 'output' : 'combiner' }];
        }
        const spoiler = machines.find(
            (one) =>
                canFilter(one) && takes(one, type) && one.line === line && one.slot < combiner.slot && one.slot > (maker?.slot ?? 0),
        );
        return spoiler ? [{ type, line, reason: spoiler.kind === 'packer' ? 'packer' : 'scanner' }] : [];
    });

/** The side from which the parts come with fewer problems. */
export const bestFlip = (
    factory: Pick<FactoryState, 'lines' | 'machines'>,
    combiner: Pick<Combiner, 'line' | 'slot' | 'recipe'>,
): boolean => {
    // When no combiner makes the product yet, it will more likely come from above, and nothing stands above the first line.
    const problems = (isFlipped: boolean) =>
        partProblems(factory, { ...combiner, isFlipped }).reduce(
            (sum, { reason, line }) => sum + (reason === 'combiner' && line === 1 ? 2 : 1),
            0,
        );
    return problems(true) < problems(false);
};
