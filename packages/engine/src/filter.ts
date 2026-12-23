import {
    FILTER_TYPES,
    type BoxSource,
    type EventType,
    type FactoryLine,
    type FilterType,
    type GoodsType,
    type LineFilter,
} from '@my-app/types';
import { MAX_KEYWORDS, RARE_TYPES } from './balance';

/** Boxes with chosen keywords, for each line that has them: line position → event ids. */
export type KeywordMatches = ReadonlyMap<number, ReadonlySet<number>>;

const FILTER_LEVEL = { source: 1, type: 2, custom: 3 } as const satisfies Record<LineFilter['kind'], number>;

const SOURCE = {
    edit: 'wikipedia',
    big_edit: 'wikipedia',
    new_article: 'wikipedia',
    hot_topic: 'wikipedia',
    ai_news: 'ai',
    ai_release: 'ai',
    earthquake: 'earth',
    rocket_launch: 'earth',
} as const satisfies Record<EventType, BoxSource>;
export const sourceOf = (type: EventType): BoxSource => SOURCE[type];

export const isRare = (type: GoodsType): boolean => RARE_TYPES.some((rare) => rare === type);

/** Ordinary types the filter lets through. */
export const typesOf = (filter: LineFilter): readonly FilterType[] => {
    if (filter.kind === 'source') return FILTER_TYPES.filter((type) => sourceOf(type) === filter.source);
    return filter.kind === 'type' ? [filter.type] : filter.types;
};

export const keywordsOf = (filter: LineFilter): readonly string[] => (filter.kind === 'custom' ? filter.keywords : []);

export const isFilterAllowed = (filter: LineFilter, level: number): boolean =>
    FILTER_LEVEL[filter.kind] <= level && keywordsOf(filter).length <= MAX_KEYWORDS;

/** The server and the browser both use this one, so they always agree. */
export const matchesKeywords = (title: string, keywords: readonly string[]): boolean => {
    const text = title.toLowerCase();
    return keywords.some((keyword) => text.includes(keyword.toLowerCase()));
};

/** A rare box is taken by source alone. */
export const filterLets = (line: FactoryLine, type: EventType, eventId: number, matches: KeywordMatches): boolean => {
    const types = typesOf(line.filter);
    if (isRare(type)) return types.some((chosen) => sourceOf(chosen) === sourceOf(type));
    if (!types.some((chosen) => chosen === type)) return false;
    return keywordsOf(line.filter).length === 0 || (matches.get(line.position)?.has(eventId) ?? false);
};
