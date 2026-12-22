import { z } from 'zod';
import { eventTypeSchema, sourceUrlSchema } from './event';

/** Where a box comes from, as the filter of an arm sees it. */
export const boxSourceSchema = z.enum(['wikipedia', 'ai']);
export type BoxSource = z.infer<typeof boxSourceSchema>;

/** Rare boxes are taken by source and never by type, so a filter can not name them. */
export const filterTypeSchema = eventTypeSchema.exclude(['ai_release']);
export type FilterType = z.infer<typeof filterTypeSchema>;
export const FILTER_TYPES = filterTypeSchema.options;

export const keywordSchema = z.string().trim().min(2).max(40);

const unique = (values: readonly string[]) => new Set(values.map((value) => value.toLowerCase())).size === values.length;

/** Filter levels 1, 2 and 3. A higher level can also use the simpler filters. */
export const lineFilterSchema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('source'), source: boxSourceSchema }),
    z.object({ kind: z.literal('type'), type: filterTypeSchema }),
    z.object({
        kind: z.literal('custom'),
        types: z.array(filterTypeSchema).min(1).refine(unique, 'The same type twice'),
        /** How many are allowed is a rule of the game, see `balance.ts`. */
        keywords: z.array(keywordSchema).max(20).refine(unique, 'The same keyword twice'),
    }),
]);
export type LineFilter = z.infer<typeof lineFilterSchema>;

/** Lines are numbered from 1, the first one is at the top. The number never changes, so it is also the id. */
export const linePositionSchema = z.number().int().min(1).max(100);
/** Machine places on a line, numbered from 1, left to right. */
export const machineSlotSchema = z.number().int().min(1).max(100);

const countSchema = z.number().int().min(0);
const timeSchema = z.number().int();

/** Boxes that wait for the packer of a line. */
export const packBufferSchema = z.partialRecord(eventTypeSchema, countSchema);
export type PackBuffer = z.infer<typeof packBufferSchema>;

export const factoryLineSchema = z.object({
    position: linePositionSchema,
    armLevel: z.number().int().min(1),
    filterLevel: z.number().int().min(1),
    filter: lineFilterSchema,
    armReadyAt: timeSchema,
    packBuffer: packBufferSchema,
});
export type FactoryLine = z.infer<typeof factoryLineSchema>;

/** Only machines that can be bought today. The notifier comes with Telegram. */
export const machineKindSchema = z.enum(['packer']);
export type MachineKind = z.infer<typeof machineKindSchema>;

export const machinePlaceSchema = z.object({ line: linePositionSchema, slot: machineSlotSchema });
export type MachinePlace = z.infer<typeof machinePlaceSchema>;
export const factoryMachineSchema = machinePlaceSchema.extend({ kind: machineKindSchema });
export type FactoryMachine = z.infer<typeof factoryMachineSchema>;

export const stackSchema = z.object({ type: eventTypeSchema, packed: z.boolean(), count: z.number().int().positive() });
export type Stack = z.infer<typeof stackSchema>;

export const safeItemSchema = z.object({
    eventId: z.number().int().positive(),
    type: eventTypeSchema,
    caughtAt: timeSchema,
});
export type SafeItem = z.infer<typeof safeItemSchema>;

/** Everything the rules need to know about a factory. Times are milliseconds since the epoch. */
export const factoryStateSchema = z.object({
    moneyCents: countSchema,
    warehouseLevel: z.number().int().min(1),
    truckLevel: z.number().int().min(1),
    truckReadyAt: timeSchema,
    /** The factory is calculated up to this moment. */
    settledAt: timeSchema,
    /** Belt slots that lower lines have emptied while the box is still on its way to the lines above. */
    takenSlots: z.array(timeSchema),
    lines: z.array(factoryLineSchema).min(1),
    machines: z.array(factoryMachineSchema),
    stacks: z.array(stackSchema),
    safe: z.array(safeItemSchema),
});
export type FactoryState = z.infer<typeof factoryStateSchema>;

/** Price multipliers in thousandths: 1000 means the base price. */
export const priceMultipliersSchema = z.record(eventTypeSchema, z.number().int().positive());
export type PriceMultipliers = z.infer<typeof priceMultipliersSchema>;

/** `GET /prices` */
export const pricesSchema = z.object({ multipliers: priceMultipliersSchema });
export type Prices = z.infer<typeof pricesSchema>;

/** What the factory did while the player was away. */
export const awayReportSchema = z.object({
    /** When the player came back. A later return has a later moment, so the page shows every report once. */
    until: timeSchema,
    caught: z.number().int().positive(),
    /** What the new boxes would bring by truck. */
    valueCents: countSchema,
    rare: z.array(z.object({ eventId: z.number().int().positive(), type: eventTypeSchema, title: z.string() })),
});
export type AwayReport = z.infer<typeof awayReportSchema>;

/** The answer to `GET /factory` and to every change. */
export const factoryViewSchema = z.object({
    factory: factoryStateSchema,
    multipliers: priceMultipliersSchema,
    /** Title and link of every box in the safe. They outlive the event itself. */
    safeDetails: z.array(z.object({ eventId: z.number().int().positive(), title: z.string(), url: sourceUrlSchema })),
    /** Stays in the answers for a few minutes after a return, so a lost answer does not lose the report. */
    away: awayReportSchema.nullable().default(null),
});
export type FactoryView = z.infer<typeof factoryViewSchema>;

export const idempotencyKeySchema = z.uuid();

export const upgradeRequestSchema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('arm'), line: linePositionSchema }),
    z.object({ kind: z.literal('filter'), line: linePositionSchema }),
    z.object({ kind: z.literal('warehouse') }),
    z.object({ kind: z.literal('truck') }),
]);
export type UpgradeRequest = z.infer<typeof upgradeRequestSchema>;

export const linePositionParamSchema = z.object({ position: z.coerce.number().pipe(linePositionSchema) });
export const setFilterRequestSchema = z.object({ filter: lineFilterSchema });
export type SetFilterRequest = z.infer<typeof setFilterRequestSchema>;

export const buyMachineRequestSchema = factoryMachineSchema;
export type BuyMachineRequest = z.infer<typeof buyMachineRequestSchema>;
export const moveMachineRequestSchema = z.object({ from: machinePlaceSchema, to: machinePlaceSchema });
export type MoveMachineRequest = z.infer<typeof moveMachineRequestSchema>;

export const saleViaSchema = z.enum(['truck', 'black_market']);
export type SaleVia = z.infer<typeof saleViaSchema>;
export const saleRequestSchema = z.object({
    via: saleViaSchema,
    /** `best`: as many of the most valuable boxes as fit. The black market takes everything. */
    stacks: z.union([z.literal('best'), z.array(stackSchema).max(50)]),
    safeEventIds: z.array(z.number().int().positive()).max(10).default([]),
});
export type SaleRequest = z.input<typeof saleRequestSchema>;
