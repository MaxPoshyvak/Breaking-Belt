import type {
    EventType,
    FactoryLine,
    FactoryMachine,
    FactoryState,
    LineFilter,
    MachineKind,
    MachinePlace,
    UpgradeRequest,
} from '@my-app/types';
import { ARM, FILTER, LINES, NOTIFIER, PACKER, STARTER_STACKS, TRUCK, WAREHOUSE } from './balance';
import { isFilterAllowed } from './filter';
import { GameError } from './game-error';
import { changeStack, countSlots, freeSlots, hasMachine } from './warehouse';

const newLine = (position: number, now: number): FactoryLine => ({
    position,
    armLevel: 1,
    filterLevel: 1,
    filter: { kind: 'source', source: 'wikipedia' },
    armReadyAt: now,
    packBuffer: {},
});

/** What every player starts with (docs/spec.md §3). */
export const createStarterFactory = (now: number): FactoryState => ({
    moneyCents: 0,
    warehouseLevel: 1,
    truckLevel: 1,
    truckReadyAt: now,
    settledAt: now,
    takenSlots: [],
    lines: [newLine(1, now)],
    machines: [],
    stacks: [...STARTER_STACKS],
    safe: [],
});

export const findLine = (state: FactoryState, position: number): FactoryLine => {
    const line = state.lines.find((one) => one.position === position);
    if (!line) throw new GameError('LINE_NOT_FOUND');
    return line;
};

/** Price of the next step in cents, or null when everything is bought. */
export const upgradeCost = (state: FactoryState, upgrade: UpgradeRequest): number | null => {
    if (upgrade.kind === 'warehouse') return WAREHOUSE.costs[state.warehouseLevel - 1] ?? null;
    if (upgrade.kind === 'truck') return TRUCK.costs[state.truckLevel - 1] ?? null;
    const line = findLine(state, upgrade.line);
    if (upgrade.kind === 'arm') return ARM.costs[line.armLevel - 1] ?? null;
    return FILTER.costs[line.filterLevel - 1] ?? null;
};
export const nextLineCost = (state: FactoryState): number | null => LINES.costs[state.lines.length - 1] ?? null;
export const nextPackerCost = (state: FactoryState): number | null => 
    PACKER.costs[state.machines.filter(({ kind }) => kind === 'packer').length] ?? null;

const pay = (state: FactoryState, cost: number | null): FactoryState => {
    if (cost === null) throw new GameError('MAX_LEVEL');
    if (state.moneyCents < cost) throw new GameError('NOT_ENOUGH_MONEY');
    return { ...state, moneyCents: state.moneyCents - cost };
};

const withLine = (state: FactoryState, line: FactoryLine): FactoryState => ({
    ...state,
    lines: state.lines.map((one) => (one.position === line.position ? line : one)),
});

export const buyUpgrade = (state: FactoryState, upgrade: UpgradeRequest): FactoryState => {
    const paid = pay(state, upgradeCost(state, upgrade));
    if (upgrade.kind === 'warehouse') return { ...paid, warehouseLevel: paid.warehouseLevel + 1 };
    if (upgrade.kind === 'truck') return { ...paid, truckLevel: paid.truckLevel + 1 };
    const line = findLine(paid, upgrade.line);
    if (upgrade.kind === 'arm') return withLine(paid, { ...line, armLevel: line.armLevel + 1 });
    return withLine(paid, { ...line, filterLevel: line.filterLevel + 1 });
};

/** A new line always goes under the last one. */
export const buyLine = (state: FactoryState, now: number): FactoryState => {
    const paid = pay(state, nextLineCost(state));
    return { ...paid, lines: [...paid.lines, newLine(paid.lines.length + 1, now)] };
};

export const setFilter = (state: FactoryState, position: number, filter: LineFilter): FactoryState => {
    const line = findLine(state, position);
    if (!isFilterAllowed(filter, line.filterLevel)) throw new GameError('FILTER_LEVEL_TOO_LOW');
    return withLine(state, { ...line, filter });
};

export const machineFilterLevel = (kind: MachineKind): number => (kind === 'packer' ? PACKER : NOTIFIER).filterLevel;

const checkPlace = (state: FactoryState, { kind, line, slot }: FactoryMachine) => {
    if (findLine(state, line).filterLevel < machineFilterLevel(kind)) throw new GameError('FILTER_LEVEL_TOO_LOW');
    if (slot > LINES.machineSlots) throw new GameError('MACHINE_NOT_FOUND');
    if (state.machines.some((one) => one.line === line && one.slot === slot)) throw new GameError('SLOT_TAKEN');
    // A second one on the same line would have nothing to do.
    if (hasMachine(state, kind, line)) throw new GameError(kind === 'packer' ? 'PACKER_ON_LINE' : 'NOTIFIER_ON_LINE');
};

const sortMachines = (machines: FactoryMachine[]) => machines.sort((a, b) => a.line - b.line || a.slot - b.slot);

export const buyMachine = (state: FactoryState, machine: FactoryMachine): FactoryState => {
    checkPlace(state, machine);
    const paid = machine.kind === 'packer' ? pay(state, nextPackerCost(state)) : state;
    return { ...paid, machines: sortMachines([...paid.machines, machine]) };
};

/** Free. When a packer leaves its line, the boxes that waited in it go to the warehouse one by one. */
export const moveMachine = (state: FactoryState, from: MachinePlace, to: MachinePlace): FactoryState => {
    const machine = state.machines.find((one) => one.line === from.line && one.slot === from.slot);
    if (!machine) throw new GameError('MACHINE_NOT_FOUND');
    const without = { ...state, machines: state.machines.filter((one) => one !== machine) };
    checkPlace(without, { ...machine, ...to });
    const moved = { ...without, machines: sortMachines([...without.machines, { ...machine, ...to }]) };
    if (machine.kind !== 'packer' || from.line === to.line) return moved;

    const line = findLine(state, from.line);
    const waiting = Object.entries(line.packBuffer).map(([type, count]) => ({
        type: type as EventType,
        packed: false,
        count,
    }));
    if (countSlots(waiting) > freeSlots(state)) throw new GameError('WAREHOUSE_FULL');
    return { ...withLine(moved, { ...line, packBuffer: {} }), stacks: waiting.reduce(changeStack, moved.stacks) };
};
