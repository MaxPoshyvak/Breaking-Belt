import { NOTIFIER } from '@my-app/engine';
import { aiSourceSchema, type EventType } from '@my-app/types';
import { IntlMessageFormat } from 'intl-messageformat';
import en from '../../messages/en.json';
import uk from '../../messages/uk.json';

const MESSAGES = { en, uk };
export type Locale = keyof typeof MESSAGES;

/** Telegram allows a few tags, so everything else has to be escaped. */
export const escapeHtml = (text: string): string =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const bold = (text: string) => `<b>${escapeHtml(text)}</b>`;
const link = (text: string, url: string) => `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>`;

export interface NoticeEvent {
    type: EventType;
    source: string;
    title: string;
    url: string;
}

export interface Digest {
    /** Events that had no place among the messages of the day. */
    events: { title: string; url: string }[];
    counts: { type: 'edit' | 'big_edit' | 'new_article'; count: number }[];
    warehouse: { used: number; total: number };
}

const MAX_LISTED = 10;

const formatter = (locale: Locale) => (text: string, values?: Record<string, string | number>) =>
    String(new IntlMessageFormat(text, locale).format(values));

const sourceName = (source: string, locale: Locale): string => {
    const { source: names } = MESSAGES[locale];
    const ai = aiSourceSchema.safeParse(source);
    if (ai.success) return names[ai.data];
    const code = source.replace(/wiki$/, '').replaceAll('_', '-');
    const language = new Intl.DisplayNames(locale, { type: 'language' }).of(code) ?? code;
    // Bun starts Ukrainian names of languages with a capital letter, which is wrong inside a sentence.
    return formatter(locale)(names.wikipedia, { language: locale === 'uk' ? language.toLowerCase() : language });
};

/** One event. It never says where the box went: the factory is not calculated at this moment. */
export const noticeText = ({ type, source, title, url }: NoticeEvent, locale: Locale): string =>
    [bold(MESSAGES[locale].eventType[type]), link(title, url), escapeHtml(sourceName(source, locale))].join('\n');

/** The first message after Telegram is connected, and the answer to `/start`. */
export const welcomeText = (locale: Locale, publicUrl: string): string => {
    const texts = MESSAGES[locale].welcome;
    const t = formatter(locale);
    const rules = [t(texts.rare, { max: NOTIFIER.instantPerDay }), texts.frequent, t(texts.digest, { hour: NOTIFIER.digestHour })];
    return [
        bold(texts.title),
        [escapeHtml(texts.rules), ...rules.map((rule) => `• ${escapeHtml(rule)}`)].join('\n'),
        escapeHtml(t(texts.machine, { level: NOTIFIER.filterLevel })),
        link(MESSAGES[locale].digest.open, publicUrl),
    ].join('\n\n');
};

/** The answer to `/start` in a chat that no factory is connected to. */
export const strangerText = (locale: Locale, publicUrl: string): string => {
    const texts = MESSAGES[locale].stranger;
    return [bold(texts.title), escapeHtml(texts.text), link(texts.open, publicUrl)].join('\n\n');
};

/** The one message of the evening. */
export const digestText = ({ events, counts, warehouse }: Digest, locale: Locale, publicUrl: string): string => {
    const texts = MESSAGES[locale].digest;
    const t = formatter(locale);
    const parts = [bold(texts.title)];
    if (events.length > 0) {
        const lines = events.slice(0, MAX_LISTED).map(({ title, url }) => `• ${link(title, url)}`);
        const more = events.length - lines.length;
        parts.push([escapeHtml(texts.rest), ...lines, ...(more > 0 ? [escapeHtml(t(texts.more, { count: more }))] : [])].join('\n'));
    }
    if (counts.length > 0) {
        const lines = counts.map(({ type, count }) => escapeHtml(t(texts[type], { count })));
        parts.push([escapeHtml(texts.counts), ...lines].join('\n'));
    }
    if (parts.length === 1) parts.push(escapeHtml(texts.nothing));
    parts.push(escapeHtml(t(warehouse.used >= warehouse.total ? texts.full : texts.warehouse, warehouse)));
    parts.push(link(texts.open, publicUrl));
    return parts.join('\n\n');
};
