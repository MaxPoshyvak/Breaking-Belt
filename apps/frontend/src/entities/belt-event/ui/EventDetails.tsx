'use client';

import { namedSourceSchema, wikiLanguage, type EventCard } from '@my-app/types';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { ApiError } from '@/shared/api/apiClient';
import { useGetEvent } from '../hooks/useGetEvent';
import { GoodsIcon } from './GoodsIcon';

const useSourceName = () => {
    const t = useTranslations('source');
    const locale = useLocale();
    return (source: string): string => {
        const named = namedSourceSchema.safeParse(source);
        return named.success ? t(named.data) : t('wikipedia', { language: wikiLanguage(source, locale) });
    };
};

const useSummary = () => {
    const t = useTranslations('event');
    return ({ type, meta }: EventCard): string | null => {
        if (type === 'hot_topic') return meta.editors ? t('editors', { count: meta.editors }) : null;
        const { bytes } = meta;
        if (bytes === undefined) return null;
        if (type === 'new_article') return t('created', { bytes });
        if (bytes === 0) return t('sameSize');
        return bytes > 0 ? t('grew', { bytes }) : t('shrank', { bytes: -bytes });
    };
};

const LINK_TEXT = {
    edit: 'seeEdit',
    big_edit: 'seeEdit',
    new_article: 'readArticle',
    hot_topic: 'readArticle',
    ai_news: 'openSource',
    ai_release: 'openSource',
    earthquake: 'openSource',
    rocket_launch: 'openSource',
} as const;

/** The cross of the window is at the top right. */
const BESIDE_CROSS = 'pr-10';
const TITLE = 'text-2xl leading-tight font-semibold wrap-anywhere';
const LINK = 'self-start font-semibold text-money underline underline-offset-4';

interface Props {
    id: number;
    titleId: string;
    /** What the safe remembers about a box. The event itself is deleted after a week. */
    kept?: { title: string; url: string };
}

/** What is inside a box: what happened, when, and where to read about it. */
export const EventDetails = ({ id, titleId, kept }: Props) => {
    const { data: event, error } = useGetEvent(id);
    const t = useTranslations('event');
    const tType = useTranslations('eventType');
    const tError = useTranslations('error');
    const format = useFormatter();
    const sourceName = useSourceName();
    const summary = useSummary();

    if (error && kept) {
        return (
            <>
                <h2 id={titleId} dir="auto" className={`${TITLE} ${BESIDE_CROSS}`}>
                    {kept.title}
                </h2>
                <a href={kept.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                    {t('openSource')}
                </a>
            </>
        );
    }
    if (error) {
        return (
            <p id={titleId} role="alert" className={BESIDE_CROSS}>
                {tError(error instanceof ApiError ? error.code : 'INTERNAL_ERROR')}
            </p>
        );
    }
    if (!event) return <p id={titleId} className={BESIDE_CROSS}>{t('loading')}</p>;

    return (
        <>
            <p className={`flex items-center gap-3 font-semibold text-money ${BESIDE_CROSS}`}>
                <GoodsIcon type={event.type} />
                {tType(event.type)}
            </p>
            <h2 id={titleId} dir="auto" className={TITLE}>
                {event.title}
            </h2>
            <p>
                {sourceName(event.source)}
                <br />
                <time dateTime={event.occurredAt}>
                    {format.dateTime(new Date(event.occurredAt), { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
            </p>
            {summary(event) && <p>{summary(event)}</p>}
            <a href={event.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                {t(LINK_TEXT[event.type])}
            </a>
        </>
    );
};
