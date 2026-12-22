'use client';

import type { LineFilter } from '@my-app/types';
import { useTranslations } from 'next-intl';

/** Short name of what a line catches, for its sign. */
export const useFilterName = () => {
    const t = useTranslations('filter');
    const tType = useTranslations('eventType');
    return (filter: LineFilter): string => {
        if (filter.kind === 'source') return t(filter.source);
        if (filter.kind === 'type') return tType(filter.type);
        const [first, ...others] = filter.types;
        const types = first && others.length === 0 ? tType(first) : t('several', { count: filter.types.length });
        const [keyword, ...more] = filter.keywords;
        if (!keyword) return types;
        return t('withKeywords', { types, keywords: more.length > 0 ? `${keyword}…` : keyword });
    };
};
