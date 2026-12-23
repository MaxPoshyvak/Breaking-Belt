'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { isFilterAllowed, keywordsOf, MAX_KEYWORDS, sourceOf, typesOf } from '@my-app/engine';
import {
    boxSourceSchema,
    FILTER_TYPES,
    setFilterRequestSchema,
    type FactoryLine,
    type LineFilter,
    type SetFilterRequest,
} from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useSetFilter } from '../hooks/useSetFilter';

const KINDS = ['source', 'type', 'custom'] as const;

/** Changes the kind of the filter and keeps as much of the old choice as possible. */
const toKind = (filter: LineFilter, kind: LineFilter['kind']): LineFilter => {
    const types = typesOf(filter);
    const first = types[0] ?? 'edit';
    if (kind === 'source') return { kind, source: sourceOf(first) };
    if (kind === 'type') return { kind, type: first };
    return { kind, types: [...types], keywords: [...keywordsOf(filter)] };
};

const splitKeywords = (text: string) =>
    text
        .split(',')
        .map((word) => word.trim())
        .filter(Boolean);

export const FilterForm = ({ line }: { line: FactoryLine }) => {
    const t = useTranslations('filter');
    const tType = useTranslations('eventType');
    const titleId = useId();
    const hintId = useId();
    const { setFilter, isPending, errorCode } = useSetFilter(line.position);
    const [keywordText, setKeywordText] = useState(keywordsOf(line.filter).join(', '));
    const [isApplied, setIsApplied] = useState(false);
    const { control, setValue, handleSubmit } = useForm<SetFilterRequest>({
        resolver: zodResolver(setFilterRequestSchema),
        defaultValues: { filter: line.filter },
    });
    const filter = useWatch({ control, name: 'filter' });

    const change = (next: LineFilter) => {
        setIsApplied(false);
        setValue('filter', next);
    };
    const isValid =
        setFilterRequestSchema.safeParse({ filter }).success && isFilterAllowed(filter, line.filterLevel);
    const isNew = JSON.stringify(filter) !== JSON.stringify(line.filter);

    const choices =
        filter.kind === 'source'
            ? boxSourceSchema.options.map((source) => ({
                  key: source,
                  name: t(source),
                  isOn: filter.source === source,
                  pick: () => change({ kind: 'source', source }),
              }))
            : FILTER_TYPES.map((type) => ({
                  key: type,
                  name: tType(type),
                  isOn: typesOf(filter).includes(type),
                  pick: () => {
                      if (filter.kind === 'type') return change({ kind: 'type', type });
                      const types = filter.types.includes(type)
                          ? filter.types.filter((one) => one !== type)
                          : [...filter.types, type];
                      change({ ...filter, types });
                  },
              }));

    return (
        <form
            aria-labelledby={titleId}
            className="flex flex-col gap-3"
            onSubmit={handleSubmit((values) => setFilter(values.filter, () => setIsApplied(true)))}
        >
            <h3 id={titleId} className="font-semibold">
                {t('title')}
            </h3>
            {line.filterLevel > 1 && (
                <div role="group" aria-labelledby={titleId} className="flex flex-wrap gap-2">
                    {KINDS.map((kind, index) => (
                        <Button
                            key={kind}
                            aria-pressed={filter.kind === kind}
                            disabled={index + 1 > line.filterLevel}
                            title={index + 1 > line.filterLevel ? t('locked', { level: index + 1 }) : undefined}
                            onClick={() => change(toKind(filter, kind))}
                        >
                            {t(`kind.${kind}`)}
                        </Button>
                    ))}
                </div>
            )}
            <div role="group" aria-labelledby={titleId} className="flex flex-wrap gap-2">
                {choices.map(({ key, name, isOn, pick }) => (
                    <Button key={key} aria-pressed={isOn} onClick={pick}>
                        {name}
                    </Button>
                ))}
            </div>
            {filter.kind === 'custom' && (
                <label className="flex flex-col gap-1">
                    {t('keywords')}
                    <input
                        value={keywordText}
                        aria-describedby={hintId}
                        onChange={(event) => {
                            setKeywordText(event.target.value);
                            change({ ...filter, keywords: splitKeywords(event.target.value) });
                        }}
                        className="border-2 border-ink bg-steel-shade px-3 py-2"
                    />
                    <span id={hintId} className="text-sm">
                        {isValid || filter.types.length === 0
                            ? t('keywordsHint', { max: MAX_KEYWORDS })
                            : t('keywordsWrong', { max: MAX_KEYWORDS })}
                    </span>
                </label>
            )}
            {filter.kind === 'custom' && filter.types.length === 0 && <p>{t('noTypes')}</p>}
            {typesOf(filter).some((type) => sourceOf(type) === 'ai') && <p className="text-sm">{t('rare')}</p>}
            {typesOf(filter).some((type) => sourceOf(type) === 'earth') && <p className="text-sm">{t('rareEarth')}</p>}
            <ErrorText code={errorCode} />
            <div className="flex items-center gap-3">
                <Button type="submit" disabled={!isValid || !isNew || isPending}>
                    {t('apply')}
                </Button>
                <p role="status">{isApplied && t('applied')}</p>
            </div>
        </form>
    );
};
