import type { EventType, FactoryLine, FactoryState } from '@my-app/types';
import { FREQUENT_TYPES } from './balance';
import { isRare, keywordsOf, matchesKeywords, sourceOf, typesOf } from './filter';
import { hasMachine } from './warehouse';

interface Lines extends Pick<FactoryState, 'machines'> {
    lines: Pick<FactoryLine, 'position' | 'filter'>[];
}

const watchingLines = ({ lines, machines }: Lines) =>
    lines.filter(({ position }) => hasMachine({ machines }, 'notifier', position));

const isFrequent = (type: EventType): boolean => FREQUENT_TYPES.some((one) => one === type);

/**
 * Whether the player gets a message about this box right away. It does not matter if the arm is busy
 * or the warehouse is full: only the filter of a line with a notifier counts (docs/spec.md §7).
 */
export const isWorthNotice = (factory: Lines, { type, title }: { type: EventType; title: string }): boolean => {
    if (isRare(type)) {
        // The lowest line of the source takes a rare box, so only its notifier speaks.
        const [taker] = factory.lines
            .filter(({ filter }) => typesOf(filter).some((chosen) => sourceOf(chosen) === sourceOf(type)))
            .sort((a, b) => b.position - a.position);
        return taker !== undefined && hasMachine(factory, 'notifier', taker.position);
    }
    return watchingLines(factory).some(({ filter }) => {
        if (!typesOf(filter).some((chosen) => chosen === type)) return false;
        const keywords = keywordsOf(filter);
        return keywords.length === 0 ? !isFrequent(type) : matchesKeywords(title, keywords);
    });
};

/** Frequent types the player watches without keywords. The evening list only counts them. */
export const digestTypes = (factory: Lines): (typeof FREQUENT_TYPES)[number][] => {
    const types = watchingLines(factory)
        .filter(({ filter }) => keywordsOf(filter).length === 0)
        .flatMap(({ filter }) => typesOf(filter));
    return FREQUENT_TYPES.filter((type) => types.some((chosen) => chosen === type));
};
