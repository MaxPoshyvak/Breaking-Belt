import type {
    BuyMachineRequest,
    CombinerSettings,
    FactoryLine,
    FactoryMachine,
    FactoryState,
    LineFilter,
    MachineFilter,
    MachineKind,
    MachinePlace,
    PackKey,
    Stack,
    UpgradeRequest,
} from '@my-app/types';
import { ARM, COMBINER, FILTER, LINE_BELT, LINES, MACHINE_FILTER, NOTIFIER, PACKER, REFUND_PERCENT, SCANNER, STARTER_STACKS, TRUCK, WAREHOUSE } from './balance';
import { isFilterAllowed } from './filter';
import { GameError } from './game-error';
import { canFilter, hasMachine, isSamePlace, machineAt, partLine, placesOf, recipeOf, takes, type FilteredMachine } from './machines';
import { travel, type Goods, type Step } from './travel';
import { byKind, changeStack, countSlots, freeSlots, isSameStack } from './warehouse';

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
    lineBeltLevel: 1,
    truckReadyAt: now,
    settledAt: now,
    takenSlots: [],
    lines: [newLine(1, now)],
    machines: [],
    stacks: [...STARTER_STACKS],
    safe: [],
    orders: { open: [], nextAt: 0, made: 0 },
});

export const findLine = (state: FactoryState, position: number): FactoryLine => {
    const line = state.lines.find((one) => one.position === position);
    if (!line) throw new GameError('LINE_NOT_FOUND');
    return line;
};

const findMachine = (state: FactoryState, place: MachinePlace): FactoryMachine => {
    const machine = machineAt(state, place);
    if (!machine) throw new GameError('MACHINE_NOT_FOUND');
    return machine;
};
const findScanner = (state: FactoryState, place: MachinePlace) => {
    const machine = findMachine(state, place);
    if (machine.kind !== 'scanner') throw new GameError('MACHINE_NOT_FOUND');
    return machine;
};
const findFiltered = (state: FactoryState, place: MachinePlace): FilteredMachine => {
    const machine = findMachine(state, place);
    if (!canFilter(machine)) throw new GameError('MACHINE_NOT_FOUND');
    return machine;
};
const withMachine = (state: FactoryState, old: FactoryMachine, next: FactoryMachine): FactoryState => ({
    ...state,
    machines: state.machines.map((one) => (one === old ? next : one)),
});

/** Price of the next step in cents, or null when everything is bought. */
export const upgradeCost = (state: FactoryState, upgrade: UpgradeRequest): number | null => {
    if (upgrade.kind === 'warehouse') return WAREHOUSE.costs[state.warehouseLevel - 1] ?? null;
    if (upgrade.kind === 'truck') return TRUCK.costs[state.truckLevel - 1] ?? null;
    if (upgrade.kind === 'lineBelt') return LINE_BELT.costs[state.lineBeltLevel - 1] ?? null;
    if (upgrade.kind === 'scannerSpeed') return SCANNER.speedCosts[findScanner(state, upgrade).speedLevel - 1] ?? null;
    if (upgrade.kind === 'machineFilter') return findFiltered(state, upgrade).filter ? null : MACHINE_FILTER.cost;
    const line = findLine(state, upgrade.line);
    if (upgrade.kind === 'arm') return ARM.costs[line.armLevel - 1] ?? null;
    return FILTER.costs[line.filterLevel - 1] ?? null;
};
/** Speed of the lines, in percent of what everybody starts with. */
export const lineBeltPercent = (level: number): number => LINE_BELT.speedPercent[level - 1] ?? LINE_BELT.speedPercent[0];
export const nextLineCost = (state: FactoryState): number | null => LINES.costs[state.lines.length - 1] ?? null;

const MACHINE_COSTS: Record<MachineKind, readonly number[]> = {
    packer: PACKER.costs,
    scanner: SCANNER.costs,
    combiner: COMBINER.costs,
    notifier: [],
};
/** Price of the next machine of this kind, or null when all of them are bought. The notifier is free. */
export const nextMachineCost = (state: FactoryState, kind: MachineKind): number | null =>
    kind === 'notifier' ? 0 : (MACHINE_COSTS[kind][state.machines.filter((one) => one.kind === kind).length] ?? null);

/**
 * What the player gets back for this machine and its upgrades. The machine itself follows the price of the last one
 * bought: buying it again costs exactly that, so a removal always loses the same share and can never earn.
 */
export const machineRefund = (state: FactoryState, machine: FactoryMachine): number => {
    const { kind } = machine;
    const last = MACHINE_COSTS[kind][state.machines.filter((one) => one.kind === kind).length - 1] ?? 0;
    return Math.floor(((last + machineUpgradesCost(machine)) * REFUND_PERCENT) / 100);
};
/** What the player has paid for the upgrades of this one machine. */
export const machineUpgradesCost = (machine: FactoryMachine): number => {
    const speed = machine.kind === 'scanner' ? SCANNER.speedCosts.slice(0, machine.speedLevel - 1) : [];
    return speed.reduce((sum, cost) => sum + cost, canFilter(machine) && machine.filter ? MACHINE_FILTER.cost : 0);
};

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
    if (upgrade.kind === 'lineBelt') return { ...paid, lineBeltLevel: paid.lineBeltLevel + 1 };
    if (upgrade.kind === 'scannerSpeed') {
        const scanner = findScanner(paid, upgrade);
        return withMachine(paid, scanner, { ...scanner, speedLevel: scanner.speedLevel + 1 });
    }
    if (upgrade.kind === 'machineFilter') {
        const machine = findFiltered(paid, upgrade);
        // It takes everything until the player chooses.
        return withMachine(paid, machine, { ...machine, filter: { mode: 'except', types: [] } });
    }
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

/** The scanner and the combiner work with any filter: what they don't need rides on. */
export const machineFilterLevel = (kind: MachineKind): number =>
    ({ packer: PACKER.filterLevel, notifier: NOTIFIER.filterLevel, scanner: 1, combiner: 1 })[kind];

const SECOND_ON_LINE = { packer: 'PACKER_ON_LINE', notifier: 'NOTIFIER_ON_LINE', scanner: 'SCANNER_ON_LINE' } as const;

/** Why a machine of this kind can not stand here, or null when it can. */
export const placeProblem = (state: FactoryState, kind: MachineKind, place: MachinePlace): GameError['code'] | null => {
    if (place.slot > LINES.machineSlots) return 'MACHINE_NOT_FOUND';
    for (const { line, slot } of placesOf({ kind, ...place })) {
        const under = state.lines.find((one) => one.position === line);
        if (!under) return line === place.line ? 'LINE_NOT_FOUND' : 'NO_LINE_BELOW';
        if (under.filterLevel < machineFilterLevel(kind)) return 'FILTER_LEVEL_TOO_LOW';
        if (machineAt(state, { line, slot })) return 'SLOT_TAKEN';
    }
    // A second one on the same line would have nothing to do.
    return kind !== 'combiner' && hasMachine(state, kind, place.line) ? SECOND_ON_LINE[kind] : null;
};

const checkPlace = (state: FactoryState, kind: MachineKind, place: MachinePlace) => {
    const problem = placeProblem(state, kind, place);
    if (problem) throw new GameError(problem);
};

/** Every place where a machine could stand, if it were taken away from where it is now. */
export const freePlaces = (state: FactoryState, machine: FactoryMachine): MachinePlace[] => {
    const without = { ...state, machines: state.machines.filter((one) => one !== machine) };
    return state.lines
        .flatMap(({ position }) => Array.from({ length: LINES.machineSlots }, (_, index) => ({ line: position, slot: index + 1 })))
        .filter((place) => !isSamePlace(place, machine) && placeProblem(without, machine.kind, place) === null);
};

const sortMachines = (machines: FactoryMachine[]) => machines.sort((a, b) => a.line - b.line || a.slot - b.slot);

const newMachine = (request: BuyMachineRequest): FactoryMachine => {
    if (request.kind === 'scanner') return { ...request, readyAt: 0, speedLevel: 1 };
    return request.kind === 'combiner' ? { ...request, trays: [0, 0] } : request;
};

export const buyMachine = (state: FactoryState, request: BuyMachineRequest): FactoryState => {
    checkPlace(state, request.kind, request);
    const paid = pay(state, nextMachineCost(state, request.kind));
    return { ...paid, machines: sortMachines([...paid.machines, newMachine(request)]) };
};

/** Puts what waited in a machine on the shelves. */
const store = (state: FactoryState, stacks: Stack[]): FactoryState => {
    if (countSlots(stacks) > freeSlots(state)) throw new GameError('WAREHOUSE_FULL');
    return { ...state, stacks: stacks.reduce(changeStack, state.stacks) };
};

const goodsOf = (key: PackKey): Goods => {
    const [type, scanned] = key.split(':') as [Goods['type'], string?];
    return { type, scanned: scanned !== undefined, packed: false };
};

/** Everything that waits in a machine for others. The shelves of a packer never change places. */
export const goodsInside = ({ lines }: Pick<FactoryState, 'lines'>, machine: FactoryMachine): Stack[] => {
    if (machine.kind === 'packer') {
        const buffer = lines.find(({ position }) => position === machine.line)?.packBuffer ?? {};
        return (Object.entries(buffer) as [PackKey, number][]).map(([key, count]) => ({ ...goodsOf(key), count })).sort(byKind);
    }
    if (machine.kind !== 'combiner') return [];
    return recipeOf(machine.recipe)
        .parts.map(({ type }, index) => ({ type, scanned: false, packed: false, count: machine.trays[index]! }))
        .filter(({ count }) => count > 0);
};

/** Free. When a packer leaves its line, the goods that waited in it go to the warehouse one by one. */
export const moveMachine = (state: FactoryState, from: MachinePlace, to: MachinePlace): FactoryState => {
    const machine = findMachine(state, from);
    const without = { ...state, machines: state.machines.filter((one) => one !== machine) };
    checkPlace(without, machine.kind, to);
    const moved = { ...without, machines: sortMachines([...without.machines, { ...machine, ...to }]) };
    if (machine.kind !== 'packer' || machine.line === to.line) return moved;

    const line = findLine(state, machine.line);
    return store(withLine(moved, { ...line, packBuffer: {} }), goodsInside(state, machine));
};

/** Gives back a part of the price. What waited in the machine goes to the warehouse, so there must be room for it. */
export const removeMachine = (state: FactoryState, place: MachinePlace): FactoryState => {
    const machine = findMachine(state, place);
    const without = {
        ...state,
        moneyCents: state.moneyCents + machineRefund(state, machine),
        machines: state.machines.filter((one) => one !== machine),
    };
    const isPacker = machine.kind === 'packer';
    const emptied = isPacker ? withLine(without, { ...findLine(state, machine.line), packBuffer: {} }) : without;
    return store(emptied, goodsInside(state, machine));
};

/** Free. With a new recipe the old parts leave the trays for the warehouse. */
export const setCombiner = (state: FactoryState, place: MachinePlace, settings: CombinerSettings): FactoryState => {
    const machine = machineAt(state, place);
    if (machine?.kind !== 'combiner') throw new GameError('MACHINE_NOT_FOUND');
    const isSameRecipe = machine.recipe === settings.recipe;
    const next: FactoryMachine = { ...machine, ...settings, trays: isSameRecipe ? machine.trays : [0, 0] };
    const changed = withMachine(state, machine, next);
    return isSameRecipe ? changed : store(changed, goodsInside(state, machine));
};

/** Free. What waited in a packer that does not take it any more leaves for the warehouse. */
export const setMachineFilter = (state: FactoryState, place: MachinePlace, filter: MachineFilter): FactoryState => {
    const machine = findFiltered(state, place);
    if (!machine.filter) throw new GameError('NO_MACHINE_FILTER');
    const next = { ...machine, filter };
    const changed = withMachine(state, machine, next);
    if (machine.kind !== 'packer') return changed;

    const line = findLine(state, machine.line);
    const kept = (Object.entries(line.packBuffer) as [PackKey, number][]).filter(([key]) => takes(next, goodsOf(key).type));
    const left = goodsInside(state, machine).filter(({ type }) => !takes(next, type));
    return left.length === 0 ? changed : store(withLine(changed, { ...line, packBuffer: Object.fromEntries(kept) }), left);
};

/** Free. One kind of goods leaves the packer for the warehouse, as much as there is room for. The rest keeps waiting. */
export const emptyShelf = (state: FactoryState, place: MachinePlace, key: PackKey): FactoryState => {
    if (findMachine(state, place).kind !== 'packer') throw new GameError('MACHINE_NOT_FOUND');
    const line = findLine(state, place.line);
    const { [key]: waiting = 0, ...others } = line.packBuffer;
    // The packer has made a pack of them just before.
    if (waiting === 0) return state;
    const count = Math.min(waiting, freeSlots(state));
    if (count <= 0) throw new GameError('WAREHOUSE_FULL');
    const packBuffer = count < waiting ? { ...others, [key]: waiting - count } : others;
    return store(withLine(state, { ...line, packBuffer }), [{ ...goodsOf(key), count }]);
};

/**
 * Free. The player puts one plain thing from the warehouse into a tray of a combiner. When that completes the recipe,
 * the product leaves at once and goes through the machines to the right, as after a box from the belt.
 * `steps` says what the machines have done, for the picture.
 */
export const feedByHand = (state: FactoryState, place: MachinePlace, part: 0 | 1, now: number): { state: FactoryState; steps: Step[] } => {
    const machine = machineAt(state, place);
    if (machine?.kind !== 'combiner') throw new GameError('MACHINE_NOT_FOUND');
    const plain = { type: recipeOf(machine.recipe).parts[part].type, scanned: false, packed: false };
    if (!state.stacks.some((stack) => isSameStack(stack, plain))) throw new GameError('NOT_ENOUGH_STOCK');
    const taken = { ...state, stacks: changeStack(state.stacks, { ...plain, count: -1 }) };
    const trip = travel(taken, partLine(machine, part), plain.type, now, undefined, machine.slot);
    const did = trip?.steps[0]?.did;
    if (!trip || (did !== 'tray' && did !== 'combine')) throw new GameError('TRAY_FULL');
    const stacks = trip.stored ? changeStack(taken.stacks, { ...trip.stored, count: 1 }) : taken.stacks;
    return { state: { ...taken, ...trip.apply(), stacks }, steps: trip.steps };
};

export const feedCombiner = (state: FactoryState, place: MachinePlace, part: 0 | 1, now: number): FactoryState =>
    feedByHand(state, place, part, now).state;

/** Free. The whole tray of one part leaves a combiner for the warehouse, as much as there is room for. */
export const emptyTray = (state: FactoryState, place: MachinePlace, part: 0 | 1): FactoryState => {
    const machine = machineAt(state, place);
    if (machine?.kind !== 'combiner') throw new GameError('MACHINE_NOT_FOUND');
    const waiting = machine.trays[part];
    if (waiting === 0) return state;
    const count = Math.min(waiting, freeSlots(state));
    if (count <= 0) throw new GameError('WAREHOUSE_FULL');
    const trays: [number, number] = [...machine.trays];
    trays[part] -= count;
    const plain = { type: recipeOf(machine.recipe).parts[part].type, scanned: false, packed: false, count };
    return store(withMachine(state, machine, { ...machine, trays }), [plain]);
};

/**
 * Free. The player puts one thing from the warehouse on a shelf of a packer. Only on a shelf where something waits
 * already: the player helps a pack to get full, and does not start one. `steps` says what happened, for the picture.
 */
export const packByHand = (state: FactoryState, place: MachinePlace, key: PackKey): { state: FactoryState; steps: Step[] } => {
    const machine = findMachine(state, place);
    if (machine.kind !== 'packer') throw new GameError('MACHINE_NOT_FOUND');
    const line = findLine(state, machine.line);
    const { [key]: waiting = 0, ...others } = line.packBuffer;
    // The pack has just been made or the shelf sent away, so there is nothing to add to.
    if (waiting === 0) return { state, steps: [] };
    const goods = goodsOf(key);
    if (!state.stacks.some((stack) => isSameStack(stack, goods))) throw new GameError('NOT_ENOUGH_STOCK');
    const isFull = waiting + 1 >= PACKER.boxes;
    const taken = changeStack(state.stacks, { ...goods, count: -1 });
    const made = { ...goods, packed: isFull };
    return {
        state: {
            ...withLine(state, { ...line, packBuffer: isFull ? others : { ...others, [key]: waiting + 1 } }),
            stacks: isFull ? changeStack(taken, { ...made, count: 1 }) : taken,
        },
        steps: [{ did: isFull ? 'pack' : 'buffer', line: machine.line, slot: machine.slot, goods: made }],
    };
};
