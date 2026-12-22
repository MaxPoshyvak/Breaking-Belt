/** Every number that shapes the game lives here and nowhere else. */

/** The belt has one place every 2 seconds. */
export const SLOT_SECONDS = 2;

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
    editors: 5,
    windowMinutes: 60,
    /** The same article can be hot again only after this time. */
    repeatHours: 6,
} as const;

/** Belt minutes and events are kept this long, so a factory can catch up after an absence. */
export const HISTORY_DAYS = 7;
