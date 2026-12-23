import { z } from 'zod';

export const eventTypeSchema = z.enum([
    'edit',
    'big_edit',
    'new_article',
    'hot_topic',
    'ai_news',
    'ai_release',
    'earthquake',
    'rocket_launch',
]);
export type EventType = z.infer<typeof eventTypeSchema>;
export const EVENT_TYPES = eventTypeSchema.options;

/** Sources of AI stories. Wikipedia sources are wiki ids such as `enwiki`. */
export const aiSourceSchema = z.enum([
    'openai',
    'deepmind',
    'google',
    'huggingface',
    'mistral',
    'techcrunch',
    'hackernews',
]);
export type AiSource = z.infer<typeof aiSourceSchema>;

/** Every source that has a name of its own. The rest are Wikipedias. */
export const namedSourceSchema = z.enum([...aiSourceSchema.options, 'usgs', 'launch_library']);

export const wikiIdSchema = z.string().regex(/^[a-z_]{2,20}wiki$/);

/** Wikipedias whose id is not a language code that browsers know. */
const WIKI_LANGUAGES: Readonly<Record<string, string>> = {
    als: 'gsw',
    'bat-smg': 'sgs',
    'be-x-old': 'be',
    'cbk-zam': 'cbk',
    'fiu-vro': 'vro',
    'map-bms': 'jv',
    'roa-rup': 'rup',
    'roa-tara': 'nap',
    simple: 'en',
    'zh-classical': 'lzh',
    'zh-min-nan': 'nan',
    'zh-yue': 'yue',
};

/** The name of the language of a Wikipedia such as `ukwiki`. A language without a known name keeps its code. */
export const wikiLanguage = (wiki: string, locale: string): string => {
    const id = wiki.replace(/wiki$/, '').replaceAll('_', '-');
    const code = WIKI_LANGUAGES[id] ?? id;
    try {
        return new Intl.DisplayNames(locale, { type: 'language' }).of(code) ?? id;
    } catch {
        return id;
    }
};

export const eventSourceSchema = z.union([namedSourceSchema, wikiIdSchema]);

/** Boxes link only to these domains and their subdomains. */
const SOURCE_DOMAINS = [
    'wikipedia.org',
    'openai.com',
    'deepmind.google',
    'blog.google',
    'huggingface.co',
    'mistral.ai',
    'anthropic.com',
    'claude.com',
    'techcrunch.com',
    'news.ycombinator.com',
    'earthquake.usgs.gov',
    'spacelaunchnow.app',
];

export const isSourceUrl = (value: string): boolean => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return false;
    return SOURCE_DOMAINS.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
};

export const sourceUrlSchema = z.string().max(2000).refine(isSourceUrl, 'Not a known source');

export const eventTitleSchema = z.string().trim().min(1).max(300);

export const eventMetaSchema = z.object({
    /** Wikipedia: how much the text grew or shrank. For a new article, its size. */
    bytes: z.number().int().optional(),
    /** hot_topic: how many different people edited the article within the window. */
    editors: z.number().int().optional(),
});
export type EventMeta = z.infer<typeof eventMetaSchema>;

/** An event that has been classified but not stored yet. */
export const newEventSchema = z.object({
    type: eventTypeSchema,
    source: eventSourceSchema,
    title: eventTitleSchema,
    url: sourceUrlSchema,
    occurredAt: z.date(),
    meta: eventMetaSchema,
});
export type NewEvent = z.infer<typeof newEventSchema>;

/** The box card, `GET /events/:id`. */
export const eventCardSchema = z.object({
    id: z.number().int().positive(),
    type: eventTypeSchema,
    source: eventSourceSchema,
    title: z.string(),
    url: sourceUrlSchema,
    occurredAt: z.iso.datetime(),
    meta: eventMetaSchema,
});
export type EventCard = z.infer<typeof eventCardSchema>;

export const eventIdParamSchema = z.object({
    id: z.coerce.number().int().positive().max(2_147_483_647),
});
