import { z } from 'zod';
import { EVENT_TYPES, eventTypeSchema, sourceUrlSchema, type EventType } from './event';
import { GOODS_TYPES, goodsTypeSchema, productTypeSchema, type GoodsType } from './goods';

/** Where a box comes from, as the filter of an arm sees it. */
export const boxSourceSchema = z.enum(['wikipedia', 'ai', 'earth']);
export type BoxSource = z.infer<typeof boxSourceSchema>;

/** Rare boxes are taken by source and never by type, so a filter can not name them. */
export const filterTypeSchema = eventTypeSchema.exclude(['ai_release', 'rocket_launch']);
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

const scannedKey = <T extends GoodsType>(type: T) => `${type}:scanned` as const;
/** Scanned goods never share a pack with the others, so they wait apart. */
export const packKeySchema = z.enum([...GOODS_TYPES, ...GOODS_TYPES.map(scannedKey)]);
export type PackKey = z.infer<typeof packKeySchema>;
/** Goods that wait for the packer of a line. */
export const packBufferSchema = z.partialRecord(packKeySchema, countSchema);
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

export const machineKindSchema = z.enum(['packer', 'notifier', 'scanner', 'combiner']);
export type MachineKind = z.infer<typeof machineKindSchema>;

/** A combiner stands on two lines. Its place is the one on the upper line. */
export const machinePlaceSchema = z.object({ line: linePositionSchema, slot: machineSlotSchema });
export type MachinePlace = z.infer<typeof machinePlaceSchema>;

export const combinerSettingsSchema = z.object({
    recipe: productTypeSchema,
    /** Normally the first part of the recipe comes from the upper line. Flipped: from the lower one. */
    isFlipped: z.boolean(),
    /** The product leaves on the upper line and not on the lower one. Combiners from before this choice send it down. */
    isOutputUp: z.boolean().default(false),
});
export type CombinerSettings = z.infer<typeof combinerSettingsSchema>;
/** What a form holds before it is checked. */
export type CombinerSettingsInput = z.input<typeof combinerSettingsSchema>;

/** What a scanner or a packer takes. The rest rides on as if the machine was not there. */
export const machineFilterSchema = z
    .object({ mode: z.enum(['only', 'except']), types: z.array(goodsTypeSchema).refine(unique, 'The same type twice') })
    .refine(({ mode, types }) => mode === 'except' || types.length > 0, 'The machine would take nothing');
export type MachineFilter = z.infer<typeof machineFilterSchema>;

/** There is no filter until it is bought. */
const filteredSchema = z.object({ filter: machineFilterSchema.optional() });

export const factoryMachineSchema = z.discriminatedUnion('kind', [
    machinePlaceSchema.extend({ kind: z.literal('packer'), ...filteredSchema.shape }),
    machinePlaceSchema.extend({ kind: z.literal('notifier') }),
    machinePlaceSchema.extend({
        kind: z.literal('scanner'),
        readyAt: timeSchema,
        /** Scanners from before this upgrade have the first level. */
        speedLevel: z.number().int().min(1).default(1),
        ...filteredSchema.shape,
    }),
    machinePlaceSchema.extend({
        kind: z.literal('combiner'),
        ...combinerSettingsSchema.shape,
        /** How many of each part of the recipe wait in the trays, in the order of the recipe. */
        trays: z.tuple([countSchema, countSchema]),
    }),
]);
export type FactoryMachine = z.infer<typeof factoryMachineSchema>;
export type Combiner = Extract<FactoryMachine, { kind: 'combiner' }>;

/** Goods of one kind in the warehouse. */
export const stackSchema = z.object({
    type: goodsTypeSchema,
    scanned: z.boolean().default(false),
    packed: z.boolean(),
    count: z.number().int().positive(),
});
export type Stack = z.infer<typeof stackSchema>;

export const safeItemSchema = z.object({
    eventId: z.number().int().positive(),
    type: eventTypeSchema,
    caughtAt: timeSchema,
});
export type SafeItem = z.infer<typeof safeItemSchema>;

/** `usual`: what the factory already makes. `special`: what it could make with another recipe or filter. */
export const orderKindSchema = z.enum(['usual', 'special']);
export type OrderKind = z.infer<typeof orderKindSchema>;

/** Scanned goods are as good as plain ones, so an order does not name them. */
export const orderItemSchema = z.object({
    type: goodsTypeSchema,
    packed: z.boolean(),
    count: z.number().int().positive(),
});
export type OrderItem = z.infer<typeof orderItemSchema>;

export const orderSchema = z.object({
    /** Orders of one factory are numbered from 1. */
    id: z.number().int().positive(),
    kind: orderKindSchema,
    items: z.array(orderItemSchema).min(1),
    createdAt: timeSchema,
    expiresAt: timeSchema,
});
export type Order = z.infer<typeof orderSchema>;

export const orderBookSchema = z.object({
    open: z.array(orderSchema),
    /** When the next order may come. 0 until the factory is big enough for orders. */
    nextAt: timeSchema,
    /** How many have come so far. */
    made: countSchema,
});
export type OrderBook = z.infer<typeof orderBookSchema>;

/** Everything the rules need to know about a factory. Times are milliseconds since the epoch. */
export const factoryStateSchema = z.object({
    moneyCents: countSchema,
    warehouseLevel: z.number().int().min(1),
    truckLevel: z.number().int().min(1),
    /** Speed of the lines of the player. Factories from before this upgrade have the first level. */
    lineBeltLevel: z.number().int().min(1).default(1),
    truckReadyAt: timeSchema,
    /** The factory is calculated up to this moment. */
    settledAt: timeSchema,
    /** Belt slots that lower lines have emptied while the box is still on its way to the lines above. */
    takenSlots: z.array(timeSchema),
    lines: z.array(factoryLineSchema).min(1),
    machines: z.array(factoryMachineSchema),
    stacks: z.array(stackSchema),
    safe: z.array(safeItemSchema),
    /** Factories from before the orders have none. */
    orders: orderBookSchema.default({ open: [], nextAt: 0, made: 0 }),
});
export type FactoryState = z.infer<typeof factoryStateSchema>;

/** Price multipliers in thousandths: 1000 means the base price. */
const multiplierSchema = z.number().int().positive().default(1000);
/** The site and the server are not updated in the same minute, so a type that the other side does not know yet has the base price. */
export const priceMultipliersSchema = z.object(
    Object.fromEntries(EVENT_TYPES.map((type) => [type, multiplierSchema])) as Record<EventType, typeof multiplierSchema>,
);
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
    z.object({ kind: z.literal('lineBelt') }),
    /** Every machine has its own. */
    machinePlaceSchema.extend({ kind: z.literal('scannerSpeed') }),
    machinePlaceSchema.extend({ kind: z.literal('machineFilter') }),
]);
export type UpgradeRequest = z.infer<typeof upgradeRequestSchema>;

export const linePositionParamSchema = z.object({ position: z.coerce.number().pipe(linePositionSchema) });
export const setFilterRequestSchema = z.object({ filter: lineFilterSchema });
export type SetFilterRequest = z.infer<typeof setFilterRequestSchema>;

export const buyMachineRequestSchema = z.discriminatedUnion('kind', [
    machinePlaceSchema.extend({ kind: z.literal('packer') }),
    machinePlaceSchema.extend({ kind: z.literal('notifier') }),
    machinePlaceSchema.extend({ kind: z.literal('scanner') }),
    machinePlaceSchema.extend({ kind: z.literal('combiner'), ...combinerSettingsSchema.shape }),
]);
export type BuyMachineRequest = z.infer<typeof buyMachineRequestSchema>;
export const moveMachineRequestSchema = z.object({ from: machinePlaceSchema, to: machinePlaceSchema });
export type MoveMachineRequest = z.infer<typeof moveMachineRequestSchema>;

export const machinePlaceParamSchema = z.object({
    line: z.coerce.number().pipe(linePositionSchema),
    slot: z.coerce.number().pipe(machineSlotSchema),
});

/** Changes the recipe of the combiner that stands in this place, or how it works. */
export const setCombinerRequestSchema = z.object({ place: machinePlaceSchema, settings: combinerSettingsSchema });
export type SetCombinerRequest = z.infer<typeof setCombinerRequestSchema>;

export const setMachineFilterRequestSchema = z.object({ place: machinePlaceSchema, filter: machineFilterSchema });
export type SetMachineFilterRequest = z.infer<typeof setMachineFilterRequestSchema>;

/** One part of the recipe goes from the warehouse into its tray, by the number of the part. */
export const feedCombinerRequestSchema = z.object({ place: machinePlaceSchema, part: z.union([z.literal(0), z.literal(1)]) });
export type FeedCombinerRequest = z.infer<typeof feedCombinerRequestSchema>;

/** One shelf of a packer goes to the warehouse. */
export const emptyShelfRequestSchema = z.object({ place: machinePlaceSchema, goods: packKeySchema });
export type EmptyShelfRequest = z.infer<typeof emptyShelfRequestSchema>;

export const orderIdParamSchema = z.object({ id: z.coerce.number().pipe(z.number().int().positive()) });

export const saleViaSchema = z.enum(['truck', 'black_market']);
export type SaleVia = z.infer<typeof saleViaSchema>;
export const saleRequestSchema = z.object({
    via: saleViaSchema,
    /** `best`: as many of the most valuable boxes as fit. The black market takes everything. */
    stacks: z.union([z.literal('best'), z.array(stackSchema).max(100)]),
    safeEventIds: z.array(z.number().int().positive()).max(10).default([]),
});
export type SaleRequest = z.input<typeof saleRequestSchema>;
