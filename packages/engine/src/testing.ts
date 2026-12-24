import {
    GOODS_TYPES,
    PRODUCT_TYPES,
    type EventType,
    type FactoryLine,
    type FactoryMachine,
    type FactoryState,
    type LineFilter,
    type MachineFilter,
    type ProductType,
} from '@my-app/types';
import { LINES } from './balance';
import { SLOT_MS } from './belt';
import { createStarterFactory } from './build';
import type { SettleBox } from './settle';

/** Shared by the tests of the engine. Not a part of the package. */
export const START = Date.UTC(2026, 11, 22, 12);

export const makeLine = (position: number, filter: LineFilter, extra: Partial<FactoryLine> = {}): FactoryLine => ({
    position,
    armLevel: 1,
    filterLevel: 3,
    filter,
    armReadyAt: START,
    packBuffer: {},
    ...extra,
});

export const makeFactory = (extra: Partial<FactoryState> = {}): FactoryState => ({
    ...createStarterFactory(START),
    stacks: [],
    ...extra,
});

/** One box in every slot from `from` on. A null leaves the slot empty. */
export const makeBelt = (types: readonly (EventType | null)[], from = START): Map<number, SettleBox> => {
    const boxes = new Map<number, SettleBox>();
    types.forEach((type, index) => {
        if (type) boxes.set(from + index * SLOT_MS, { type, eventId: index + 1 });
    });
    return boxes;
};

export const createRandom = (seed: number) => () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
};

const randomFilter = (random: () => number): MachineFilter | undefined => {
    if (random() < 0.5) return undefined;
    const types = GOODS_TYPES.filter(() => random() < 0.5);
    return { mode: random() < 0.5 && types.length > 0 ? 'only' : 'except', types };
};

/** Any machines in any order, also in a senseless one. */
export const randomMachines = (random: () => number, lines: number): FactoryMachine[] => {
    const machines: FactoryMachine[] = [];
    const isFree = (line: number, slot: number) =>
        !machines.some((one) => one.slot === slot && (one.line === line || (one.kind === 'combiner' && one.line + 1 === line)));
    for (let line = 1; line <= lines; line++) {
        for (let slot = 1; slot <= LINES.machineSlots; slot++) {
            if (!isFree(line, slot)) continue;
            const roll = random();
            const has = (kind: string) => machines.some((one) => one.kind === kind && one.line === line);
            if (roll < 0.45 && line < lines && isFree(line + 1, slot)) {
                machines.push(makeCombiner(line, slot, PRODUCT_TYPES[Math.floor(random() * PRODUCT_TYPES.length)]!, {
                    isFlipped: random() < 0.5,
                    isOutputUp: random() < 0.5,
                }));
            } else if (roll < 0.65 && !has('scanner')) {
                machines.push({ kind: 'scanner', line, slot, readyAt: 0, speedLevel: 1 + Math.floor(random() * 4), filter: randomFilter(random) });
            } else if (roll < 0.85 && !has('packer')) machines.push({ kind: 'packer', line, slot, filter: randomFilter(random) });
        }
    }
    return machines;
};

export const makeCombiner = (
    line: number,
    slot: number,
    recipe: ProductType,
    extra: Partial<Extract<FactoryMachine, { kind: 'combiner' }>> = {},
) => ({ kind: 'combiner' as const, line, slot, recipe, isFlipped: false, isOutputUp: false, trays: [0, 0] as [number, number], ...extra });
