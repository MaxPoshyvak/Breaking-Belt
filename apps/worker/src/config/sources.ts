import type { AiSource } from '@my-app/types';

/** Wikipedias on the belt. Chosen by the measured rates, see docs/spec.md §5.1. */
export const WIKIS: ReadonlySet<string> = new Set([
    'enwiki',
    'ukwiki',
    'cswiki',
    'dewiki',
    'frwiki',
    'eswiki',
    'itwiki',
    'plwiki',
    'ptwiki',
    'nlwiki',
    'svwiki',
    'fiwiki',
]);

export const WIKIPEDIA_STREAM_URL = 'https://stream.wikimedia.org/v2/stream/recentchange';

export interface Feed {
    source: AiSource;
    url: string;
}

export const FEEDS: readonly Feed[] = [
    { source: 'openai', url: 'https://openai.com/news/rss.xml' },
    { source: 'deepmind', url: 'https://deepmind.google/blog/rss.xml' },
    { source: 'google', url: 'https://blog.google/innovation-and-ai/technology/ai/rss/' },
    { source: 'huggingface', url: 'https://huggingface.co/blog/feed.xml' },
    { source: 'mistral', url: 'https://mistral.ai/news/rss' },
    // Its terms ask for the source name and a link to the full article. The box card shows both.
    { source: 'techcrunch', url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
];

export const HACKER_NEWS_URL = 'https://hn.algolia.com/api/v1/search_by_date';

/** A Hacker News story needs this many points, so one-person posts stay off the belt. */
export const HACKER_NEWS_MIN_POINTS = 20;

/** Older stories are ignored: on the first start the belt would be full of yesterday's news. */
export const STORY_MAX_AGE_HOURS = 12;
