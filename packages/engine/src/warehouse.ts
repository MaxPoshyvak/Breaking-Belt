import { EVENT_TYPES, type EventType, type FactoryLine, type FactoryState, type MachineKind, type Stack } from '@my-app/types';
import { PACKER, SAFE_PLACES, TRUCK, WAREHOUSE } from './balance';
import { typesOf } from './filter';

export const warehouseSlots = (state: FactoryState): number => WAREHOUSE.slots[state.warehouseLevel - 1] ?? 0;
export const truckSlots = (state: FactoryState): number => TRUCK.slots[state.truckLevel - 1] ?? 0;

/** A single box and a pack both take one slot. */
export const countSlots = (stacks: readonly Stack[]): number => stacks.reduce((sum, { count }) => sum + count, 0);
export const freeSlots = (state: FactoryState): number => warehouseSlots(state) - countSlots(state.stacks);
export const hasSafePlace = (state: FactoryState): boolean => state.safe.length < SAFE_PLACES;

export const isSameStack = (a: Omit<Stack, 'count'>, b: Omit<Stack, 'count'>): boolean =>
    a.type === b.type && a.packed === b.packed;

const byKind = (a: Stack, b: Stack) =>
    EVENT_TYPES.indexOf(a.type) - EVENT_TYPES.indexOf(b.type) || Number(a.packed) - Number(b.packed);

/** Adds boxes, or takes them away when `count` is below zero. The order of stacks is always the same. */
export const changeStack = (stacks: readonly Stack[], { type, packed, count }: Stack): Stack[] => {
    const old = stacks.find((stack) => isSameStack(stack, { type, packed }))?.count ?? 0;
    const rest = stacks.filter((stack) => !isSameStack(stack, { type, packed }));
    return (old + count > 0 ? [...rest, { type, packed, count: old + count }] : rest).sort(byKind);
};

export const hasMachine = (state: Pick<FactoryState, 'machines'>, kind: MachineKind, position: number): boolean =>
    state.machines.some((machine) => machine.kind === kind && machine.line === position);
export const hasPacker = (state: FactoryState, position: number): boolean => hasMachine(state, 'packer', position);

/** With a packer, a free slot is needed only for the box that completes a pack. */
export const hasRoom = (state: FactoryState, line: FactoryLine, type: EventType): boolean =>
    freeSlots(state) > 0 || (hasPacker(state, line.position) && (line.packBuffer[type] ?? 0) < PACKER.boxes - 1);

/** A line stops when there is no room for anything it could take. */
export const isLineStopped = (state: FactoryState, line: FactoryLine): boolean =>
    typesOf(line.filter).every((type) => !hasRoom(state, line, type));
