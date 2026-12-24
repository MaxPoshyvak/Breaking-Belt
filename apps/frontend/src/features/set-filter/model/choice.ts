import { keywordsOf, sourceOf, typesOf } from '@my-app/engine';
import { FILTER_TYPES, type BoxSource, type FilterType, type LineFilter } from '@my-app/types';

/** Filter level from which single types can be picked, and the one from which there can be several of them, and words. */
export const TYPE_LEVEL = 2;
export const WORDS_LEVEL = 3;

export const typesFrom = (source: BoxSource): FilterType[] => FILTER_TYPES.filter((type) => sourceOf(type) === source);

const isSame = (a: readonly FilterType[], b: readonly FilterType[]) => a.length === b.length && a.every((type) => b.includes(type));

/** The simplest filter that takes these boxes. The player only picks boxes, the kind of the filter follows from them. */
export const toFilter = (chosen: readonly FilterType[], keywords: readonly string[] = []): LineFilter => {
    const types = FILTER_TYPES.filter((type) => chosen.includes(type));
    const [first] = types;
    if (first && keywords.length === 0) {
        // The only type of its source is shown by its own name.
        if (types.length === 1) return { kind: 'type', type: first };
        const source = sourceOf(first);
        if (isSame(types, typesFrom(source))) return { kind: 'source', source };
    }
    return { kind: 'custom', types, keywords: [...keywords] };
};

export const hasSource = (filter: LineFilter, source: BoxSource): boolean =>
    typesFrom(source).every((type) => typesOf(filter).includes(type));

/** A press on a whole source. With the highest level it is added to the others or taken away. */
export const pickSource = (filter: LineFilter, source: BoxSource, level: number): LineFilter => {
    if (level < WORDS_LEVEL) return { kind: 'source', source };
    const others = typesOf(filter).filter((type) => sourceOf(type) !== source);
    return toFilter(hasSource(filter, source) ? others : [...others, ...typesFrom(source)], keywordsOf(filter));
};

/** A press on one type. With the highest level it is added to the others or taken away. */
export const pickType = (filter: LineFilter, type: FilterType, level: number): LineFilter => {
    if (level < WORDS_LEVEL) return { kind: 'type', type };
    const types = typesOf(filter);
    return toFilter(types.includes(type) ? types.filter((one) => one !== type) : [...types, type], keywordsOf(filter));
};

export const setWords = (filter: LineFilter, keywords: readonly string[]): LineFilter => toFilter(typesOf(filter), keywords);

/** Two filters that take the same boxes. */
export const isSameFilter = (a: LineFilter, b: LineFilter): boolean =>
    isSame(typesOf(a), typesOf(b)) && keywordsOf(a).join('\n') === keywordsOf(b).join('\n');
