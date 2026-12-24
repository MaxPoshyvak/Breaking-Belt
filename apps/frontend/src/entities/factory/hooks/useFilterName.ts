'use client';

import type { LineFilter } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';

/** What a line catches, in words. */
export const useFilterName = () => {
    const t = useTranslations('filter');
    const tType = useTranslations('eventType');
    const format = useFormatter();
    return (filter: LineFilter): string => {
        if (filter.kind === 'source') return t(filter.source);
        if (filter.kind === 'type') return tType(filter.type);
        const [first, ...others] = filter.types;
        const types = first && others.length === 0 ? tType(first) : format.list(filter.types.map((type) => tType(type)));
        const [keyword, ...more] = filter.keywords;
        if (!keyword) return types;
        return t('withKeywords', { types, keywords: more.length > 0 ? `${keyword}…` : keyword });
    };
};
