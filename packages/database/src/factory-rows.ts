import { byKind } from '@my-app/engine';
import { factoryMachineSchema, factoryStateSchema, stackSchema, type FactoryMachine, type FactoryState } from '@my-app/types';
import type { LineMachine, Prisma } from '@prisma/client';

/** The parts of a factory that `settle` and the actions change, as columns and rows. */
export const toRows = (state: FactoryState) => ({
    moneyCents: BigInt(state.moneyCents),
    warehouseLevel: state.warehouseLevel,
    truckLevel: state.truckLevel,
    lineBeltLevel: state.lineBeltLevel,
    truckReadyAt: new Date(state.truckReadyAt),
    settledAt: new Date(state.settledAt),
    takenSlots: state.takenSlots,
    orders: state.orders,
    lines: state.lines.map((line) => ({ ...line, armReadyAt: new Date(line.armReadyAt) })),
    machines: state.machines.map(({ kind, line, slot, ...memory }) => ({ kind, line, slot, state: memory })),
    stacks: state.stacks,
});

export const factoryParts = {
    lines: { orderBy: { position: 'asc' } },
    machines: { orderBy: [{ line: 'asc' }, { slot: 'asc' }] },
    stacks: true,
    safeItems: { orderBy: [{ caughtAt: 'asc' }, { eventId: 'asc' }] },
} as const satisfies Prisma.FactoryInclude;

type FactoryRow = Prisma.FactoryGetPayload<{ include: typeof factoryParts }>;

export const toMachine = ({ state, ...machine }: LineMachine): FactoryMachine =>
    factoryMachineSchema.parse({ ...Object(state), ...machine });

/** The database keeps text and JSON, so everything is checked on the way back. */
export const toState = (row: FactoryRow): FactoryState =>
    factoryStateSchema.parse({
        moneyCents: Number(row.moneyCents),
        warehouseLevel: row.warehouseLevel,
        truckLevel: row.truckLevel,
        lineBeltLevel: row.lineBeltLevel,
        truckReadyAt: row.truckReadyAt.getTime(),
        settledAt: row.settledAt.getTime(),
        takenSlots: row.takenSlots,
        orders: row.orders ?? undefined,
        lines: row.lines.map((line) => ({ ...line, armReadyAt: line.armReadyAt.getTime() })),
        machines: row.machines.map(toMachine),
        // The same order as in the engine.
        stacks: row.stacks.map((stack) => stackSchema.parse(stack)).sort(byKind),
        safe: row.safeItems.map((item) => ({ ...item, caughtAt: item.caughtAt.getTime() })),
    });
