'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { isFilterAllowed, keywordsOf, MAX_KEYWORDS, typesOf } from '@my-app/engine';
import { boxSourceSchema, setFilterRequestSchema, type FactoryLine, type LineFilter, type SetFilterRequest } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { DialogFooter } from '@/shared/ui/DialogFooter';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Note } from '@/shared/ui/Note';
import { useSetFilter } from '../hooks/useSetFilter';
import { isSameFilter, setWords, TYPE_LEVEL, WORDS_LEVEL } from '../model/choice';
import { SourceGroup } from './SourceGroup';

const splitKeywords = (text: string) =>
    text
        .split(',')
        .map((word) => word.trim())
        .filter(Boolean);

interface Props {
    line: FactoryLine;
    /** Stands to the right of the choice. */
    children: ReactNode;
}

/**
 * What the arm takes, picked by pictures. What can be picked depends on the level of the filter.
 * The button that saves is the footer of the window, so this has to be the last thing in the dialog.
 */
export const FilterForm = ({ line, children }: Props) => {
    const t = useTranslations('filter');
    const titleId = useId();
    const formId = useId();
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
    const level = line.filterLevel;
    const isEmpty = typesOf(filter).length === 0;
    const isValid = setFilterRequestSchema.safeParse({ filter }).success && isFilterAllowed(filter, level);
    const isNew = !isSameFilter(filter, line.filter);

    return (
        <>
            <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_24rem]">
                <form
                    id={formId}
                    aria-labelledby={titleId}
                    onSubmit={handleSubmit((values) => setFilter(values.filter, () => setIsApplied(true)))}
                >
                    <Card title={t('title')} titleId={titleId}>
                        <p className="text-sm">{t(level < TYPE_LEVEL ? 'pickSource' : level < WORDS_LEVEL ? 'pickOne' : 'pickSeveral')}</p>
                        <div role="group" aria-labelledby={titleId} className="flex flex-wrap gap-2 *:grow">
                            {boxSourceSchema.options.map((source) => (
                                <SourceGroup key={source} source={source} filter={filter} level={level} onChange={change} />
                            ))}
                        </div>
                        {level >= WORDS_LEVEL && (
                            <label className="flex flex-col gap-1">
                                <span className="font-semibold">{t('keywords')}</span>
                                <input
                                    value={keywordText}
                                    aria-describedby={hintId}
                                    onChange={(event) => {
                                        setKeywordText(event.target.value);
                                        change(setWords(filter, splitKeywords(event.target.value)));
                                    }}
                                    className="border-u border-ink bg-steel px-3 py-2"
                                />
                                <span id={hintId} className={`text-sm ${isValid || isEmpty ? 'text-rivet' : 'text-money'}`}>
                                    {t(isValid || isEmpty ? 'keywordsHint' : 'keywordsWrong', { max: MAX_KEYWORDS })}
                                </span>
                            </label>
                        )}
                    </Card>
                </form>
                {children}
            </div>
            <DialogFooter>
                <ErrorText code={errorCode} />
                <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 max-sm:justify-start">
                    <div role="status" className="text-sm">
                        {isApplied && <Note kind="done">{t('applied')}</Note>}
                        {isEmpty && <Note kind="warning">{t('noTypes')}</Note>}
                    </div>
                    <Button type="submit" form={formId} className="py-2.5 text-money low:py-1.5 max-sm:w-full" disabled={!isValid || !isNew || isPending}>
                        {t('apply')}
                    </Button>
                </div>
            </DialogFooter>
        </>
    );
};
