import type { Combiner, FactoryMachine, FactoryState, GoodsType, PackBuffer, PackKey, Stack } from '@my-app/types';
import { COMBINER, LINES, PACKER, SCANNER } from './balance';
import { isProduct, machineAt, outputLine, partLine, recipeOf, takes } from './machines';
import { freeSlots, keptSlots } from './warehouse';

/** One thing in the warehouse, or on its way there. */
export type Goods = Omit<Stack, 'count'>;

/** What a machine did with a box. `tray` and `buffer`: the box waits inside for others. */
export interface Step {
    did: 'scan' | 'tray' | 'combine' | 'buffer' | 'pack';
    line: number;
    slot: number;
    /** What leaves the machine, or what stays in it. */
    goods: Goods;
}

/** The way of one box from the arm. The factory does not change until `apply` is called. */
export interface Trip {
    steps: Step[];
    /** What comes to the warehouse, or null when the box has stayed in a machine. */
    stored: Goods | null;
    apply: () => Pick<FactoryState, 'machines' | 'lines'>;
}

export const scanCooldownMs = (speedLevel: number): number =>
    Math.round(60_000 / (SCANNER.perMinute[speedLevel - 1] ?? SCANNER.perMinute[0]));
export const packKeyOf = ({ type, scanned }: Pick<Goods, 'type' | 'scanned'>): PackKey => (scanned ? `${type}:scanned` : type);

const NO_STEPS: Step[] = [];

/**
 * Takes a box through the machines of its line, from left to right. Null when it has nowhere to go: the warehouse is
 * full, or it is surplus of a combiner and the last places are kept for products. `isReady` says whether the scanner of a line can work now.
 * A part put into a combiner by hand starts at its slot, so `firstSlot` skips the machines before it.
 */
export const travel = (
    state: FactoryState,
    position: number,
    type: GoodsType,
    at: number,
    isReady = (readyAt: number) => readyAt <= at,
    firstSlot = 1,
): Trip | null => {
    if (state.machines.length === 0) {
        const stored = { type, scanned: false, packed: false };
        return freeSlots(state) > 0 ? { steps: NO_STEPS, stored, apply: () => state } : null;
    }
    const steps: Step[] = [];
    // Most trips are only tried, so nothing is copied before `apply`.
    const changed = new Map<FactoryMachine, FactoryMachine>();
    let buffer: { line: number; packBuffer: PackBuffer } | null = null;
    let goods: Goods = { type, scanned: false, packed: false };
    let line = position;
    let isInside = false;
    let isSurplus = false;

    for (let slot = firstSlot; slot <= LINES.machineSlots && !isInside; slot++) {
        const machine = machineAt(state, { line, slot });
        const add = (did: Step['did']) => steps.push({ did, line, slot, goods });
        if (machine?.kind === 'scanner' && !goods.scanned && !goods.packed && takes(machine, goods.type) && isReady(machine.readyAt)) {
            changed.set(machine, { ...machine, readyAt: at + scanCooldownMs(machine.speedLevel) });
            goods = { ...goods, scanned: true };
            add('scan');
        } else if (machine?.kind === 'combiner' && !goods.scanned && !goods.packed) {
            const part = partOf(machine, goods.type, line);
            if (part === null) continue;
            const { parts } = recipeOf(machine.recipe);
            const trays: Combiner['trays'] = [...machine.trays];
            trays[part] += 1;
            if (trays[0] >= parts[0].count && trays[1] >= parts[1].count) {
                changed.set(machine, { ...machine, trays: [trays[0] - parts[0].count, trays[1] - parts[1].count] });
                goods = { type: machine.recipe, scanned: false, packed: false };
                line = outputLine(machine);
                isSurplus = false;
                add('combine');
            } else if (trays[part] <= COMBINER.trayPlaces) {
                changed.set(machine, { ...machine, trays });
                isInside = true;
                add('tray');
            } else isSurplus = !isProduct(goods.type);
        } else if (machine?.kind === 'packer' && !goods.packed && takes(machine, goods.type)) {
            const key = packKeyOf(goods);
            const packLine = line;
            const { [key]: old = 0, ...others } = state.lines.find((one) => one.position === packLine)!.packBuffer;
            const isFull = old + 1 >= PACKER.boxes;
            buffer = { line: packLine, packBuffer: isFull ? others : { ...others, [key]: old + 1 } };
            isInside = !isFull;
            if (isFull) goods = { ...goods, packed: true };
            add(isFull ? 'pack' : 'buffer');
        }
    }
    if (!isInside && freeSlots(state) <= (isSurplus ? keptSlots(state) : 0)) return null;
    const apply = () => ({
        machines: changed.size > 0 ? state.machines.map((one) => changed.get(one) ?? one) : state.machines,
        lines: state.lines.map((one) => (one.position === buffer?.line ? { ...one, packBuffer: buffer.packBuffer } : one)),
    });
    return { steps, stored: isInside ? null : goods, apply };
};

/** Which part of the recipe this is, or null when the combiner lets it pass. */
const partOf = (combiner: Combiner, type: GoodsType, line: number): 0 | 1 | null => {
    const { parts } = recipeOf(combiner.recipe);
    if (parts[0].type === type && partLine(combiner, 0) === line) return 0;
    return parts[1].type === type && partLine(combiner, 1) === line ? 1 : null;
};
