import type { EventType, GoodsType, OrderKind, ProductType, SaleVia, Stack } from '@my-app/types';

/** Every number that shapes the game lives here and nowhere else. */

/** The belt has one place every second. */
export const SLOT_SECONDS = 1;

/** Share of each Wikipedia type on the belt (docs/spec.md §5.3). */
export const WIKIPEDIA_MIX = {
    edit: 0.63,
    big_edit: 0.21,
    new_article: 0.16,
} as const;

/** An edit that adds at least this much text is a `big_edit`. */
export const BIG_EDIT_MIN_BYTES = 1000;

/** An article is a `hot_topic` when this many different people edit it within the window. */
export const HOT_TOPIC = {
    editors: 3,
    windowMinutes: 60,
    /** The same article can be hot again only after this time. */
    repeatHours: 6,
} as const;

/**
 * An editor who creates more new articles than this within the window works like a bot, even without the bot flag.
 * The rest of their articles is ignored, so one person can't fill the belt with one kind of box.
 */
export const MASS_AUTHOR = { articles: 3, windowMinutes: 10 } as const;

/** Belt minutes and events are kept this long, so a factory can catch up after an absence. */
export const HISTORY_DAYS = 7;
/** Events live a day longer, so every box on the belt still has its card. */
export const EVENT_KEEP_DAYS = HISTORY_DAYS + 1;

/** A new guest keeps the boxes caught since the page was opened, but no older than this. */
export const GUEST_KEEP_MINUTES = 30;

/** Guests who have not come back for this long are deleted. */
export const GUEST_KEEP_DAYS = 90;

/** After a break this long, the player gets a report about what the factory has caught. */
export const AWAY_MINUTES = 10;

/** Every box is announced this long before it reaches the lowest arm, so it can ride up the screen first. */
export const BELT_LEAD_SECONDS = 30;

/** A box needs this many belt places to get from one arm to the next one above. */
export const LINE_GAP_SLOTS = 3;

/** Base price of one box in cents. */
export const BASE_PRICE_CENTS = {
    edit: 200,
    big_edit: 500,
    new_article: 800,
    hot_topic: 2500,
    ai_news: 4000,
    ai_release: 50_000,
    earthquake: 1500,
    rocket_launch: 30_000,
} as const satisfies Record<EventType, number>;

/** Rare boxes ignore cooldown, type and keywords, and go to the safe. */
export const RARE_TYPES: readonly EventType[] = ['ai_release', 'rocket_launch'];

/** People may be hurt, so an earthquake costs the same however strong or rare it is. */
export const FIXED_PRICE_TYPES: readonly EventType[] = ['earthquake'];

/** `costs[0]` is the step from level 1 to level 2, in cents. */
export const ARM = { perMinute: [5, 6.5, 8, 10, 12], costs: [6_000, 50_000, 300_000, 1_200_000] } as const;
export const FILTER = { levels: 3, costs: [15_000, 400_000] } as const;
export const WAREHOUSE = { slots: [100, 160, 250, 400, 600], costs: [12_000, 80_000, 400_000, 1_600_000] } as const;
export const TRUCK = { slots: [20, 30, 45, 60], costs: [20_000, 150_000, 800_000], returnMinutes: 5 } as const;
/**
 * How fast the lines of the player move, all of them at once. It is only nicer to look at: what the arm has taken is
 * counted at once, so a faster belt brings neither more boxes nor more money. The shared main belt never changes.
 */
export const LINE_BELT = { speedPercent: [100, 150, 200, 300], costs: [8_000, 40_000, 200_000] } as const;
/** `costs[0]` is the second line, the first one is free. */
export const LINES = { costs: [40_000, 800_000, 2_500_000, 5_000_000, 10_000_000, 20_000_000, 40_000_000], machineSlots: 3 } as const;
/** Each of the first ones costs more than the one before. One for every line. */
export const PACKER = { costs: [100_000, 300_000, 900_000, 2_000_000, 2_000_000, 2_000_000, 2_000_000, 2_000_000], boxes: 10, pricePercent: 130, filterLevel: 2 } as const;

/**
 * The arm is faster than the scanner. What comes while it is busy goes on as it is. The speed is bought for each scanner
 * apart. More than 6 a minute would bring almost nothing: few lines make more products than that.
 */
export const SCANNER = { costs: [300_000, 1_500_000, 4_000_000, 6_000_000, 6_000_000, 6_000_000, 6_000_000, 6_000_000], perMinute: [3, 4, 5, 6], speedCosts: [250_000, 700_000, 1_500_000], pricePercent: 150 } as const;
/**
 * Every tray has room for this many of its part. What does not fit is surplus and rides on to the warehouse, but the last
 * places there are kept for products: an arm leaves surplus on the belt when no more than `keptPercent` is free. Why 20: docs/spec.md §7.
 */
export const COMBINER = { costs: [70_000, 2_000_000, 5_000_000, 10_000_000], trayPlaces: 10, keptPercent: 20 } as const;

export interface RecipePart {
    type: GoodsType;
    count: number;
}
export interface Recipe {
    parts: readonly [RecipePart, RecipePart];
    /** Of everything that has gone into the product, counted in boxes from the belt. */
    pricePercent: number;
}
/** `front_page` and `sensation` start from the product of another combiner. */
export const RECIPES = {
    digest: { parts: [{ type: 'edit', count: 3 }, { type: 'big_edit', count: 1 }], pricePercent: 250 },
    checked_article: { parts: [{ type: 'edit', count: 3 }, { type: 'new_article', count: 1 }], pricePercent: 200 },
    report: { parts: [{ type: 'big_edit', count: 2 }, { type: 'hot_topic', count: 1 }], pricePercent: 180 },
    exclusive: { parts: [{ type: 'ai_news', count: 1 }, { type: 'big_edit', count: 4 }], pricePercent: 500 },
    front_page: { parts: [{ type: 'checked_article', count: 1 }, { type: 'hot_topic', count: 1 }], pricePercent: 300 },
    sensation: { parts: [{ type: 'report', count: 1 }, { type: 'new_article', count: 2 }], pricePercent: 250 },
    day_map: { parts: [{ type: 'earthquake', count: 1 }, { type: 'new_article', count: 3 }], pricePercent: 250 },
} as const satisfies Record<ProductType, Recipe>;

/** Lets a scanner or a packer take only some of the goods. Bought once for each machine. */
export const MACHINE_FILTER = { cost: 150_000 } as const;

/** What comes back when a machine is taken away, in percent of what the last one of its kind cost and of its own upgrades. */
export const REFUND_PERCENT = 70;

/** Free. It only writes to Telegram and never earns money. */
export const NOTIFIER = { filterLevel: 2, instantPerDay: 20, digestHour: 20 } as const;

/** Notices about these types go out at once only when the player has chosen keywords: there are too many of them. */
export const FREQUENT_TYPES = ['edit', 'big_edit', 'new_article', 'earthquake'] as const satisfies readonly EventType[];
export type FrequentType = (typeof FREQUENT_TYPES)[number];

/** A guest who has opened another saved factory is deleted after this long. */
export const REPLACED_GUEST_KEEP_DAYS = 7;

export const MAX_KEYWORDS = 5;
export const SAFE_PLACES = 3;

/** What each buyer pays, in percent of the price. */
export const PAY_PERCENT = { truck: 100, black_market: 70, usual: 130, special: 200 } as const satisfies Record<SaleVia | OrderKind, number>;

export const ORDERS = {
    /** They start when the player has this many lines. */
    fromLines: 2,
    everyMinutes: 30,
    lifeHours: 8,
    maxOpen: 3,
    /** Every third order is special, if the factory has a way to make it. */
    specialEvery: 3,
    /** An order never asks for more than the factory makes in this time. */
    workMinutes: 20,
} as const;

export const STARTER_STACKS: readonly Stack[] = [
    { type: 'edit', scanned: false, packed: false, count: 8 },
    { type: 'big_edit', scanned: false, packed: false, count: 2 },
    { type: 'new_article', scanned: false, packed: false, count: 2 },
];

/** Price multipliers are in thousandths. They follow how often a type really happens (docs/spec.md §5.4). */
export const PRICE_CHANGE = {
    min: 500,
    max: 2000,
    maxStepPercent: 20,
    /** Days of counters a type needs before its price starts to move. The same days are compared. */
    commonDays: 7,
    rareDays: 30,
} as const;

/** How many events of each type a normal day has, before the belt picks some of them. */
export const EXPECTED_PER_DAY = {
    edit: 230_000,
    big_edit: 11_000,
    new_article: 9_000,
    hot_topic: 440,
    ai_news: 60,
    ai_release: 0.5,
    earthquake: 55,
    rocket_launch: 0.8,
} as const satisfies Record<EventType, number>;
