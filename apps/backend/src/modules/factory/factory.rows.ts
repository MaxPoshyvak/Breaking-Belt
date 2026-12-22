import type { Prisma } from '@my-app/database';
import { EVENT_TYPES, factoryStateSchema, type FactoryState } from '@my-app/types';

/** The parts of a factory that `settle` and the actions change, as columns and rows. */
export const toRows = (state: FactoryState) => ({
    moneyCents: BigInt(state.moneyCents),
    warehouseLevel: state.warehouseLevel,
    truckLevel: state.truckLevel,
    truckReadyAt: new Date(state.truckReadyAt),
    settledAt: new Date(state.settledAt),
    takenSlots: state.takenSlots,
    lines: state.lines.map((line) => ({ ...line, armReadyAt: new Date(line.armReadyAt) })),
    stacks: state.stacks,
});

export const factoryParts = {
    lines: { orderBy: { position: 'asc' } },
    machines: { orderBy: [{ line: 'asc' }, { slot: 'asc' }] },
    stacks: true,
    safeItems: { orderBy: [{ caughtAt: 'asc' }, { eventId: 'asc' }] },
} as const satisfies Prisma.FactoryInclude;

type FactoryRow = Prisma.FactoryGetPayload<{ include: typeof factoryParts }>;

const typeOrder = (type: string) => EVENT_TYPES.findIndex((one) => one === type);

/** The database keeps text and JSON, so everything is checked on the way back. */
export const toState = (row: FactoryRow): FactoryState =>
    factoryStateSchema.parse({
        moneyCents: Number(row.moneyCents),
        warehouseLevel: row.warehouseLevel,
        truckLevel: row.truckLevel,
        truckReadyAt: row.truckReadyAt.getTime(),
        settledAt: row.settledAt.getTime(),
        takenSlots: row.takenSlots,
        lines: row.lines.map((line) => ({ ...line, armReadyAt: line.armReadyAt.getTime() })),
        machines: row.machines,
        // The same order as in the engine.
        stacks: row.stacks.sort((a, b) => typeOrder(a.type) - typeOrder(b.type) || Number(a.packed) - Number(b.packed)),
        safe: row.safeItems.map((item) => ({ ...item, caughtAt: item.caughtAt.getTime() })),
    });
