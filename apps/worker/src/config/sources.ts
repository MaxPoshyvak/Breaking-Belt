import type { AiSource } from '@my-app/types';

/** The belt takes every language Wikipedia, but not the ones for testing the software. */
export const isWikipedia = (domain: string): boolean =>
    domain.endsWith('.wikipedia.org') && !/^test\d*\./.test(domain);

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

/** Magnitude 2.5 and more, the last day. The data is in the public domain, USGS only asks to be named. */
export const EARTHQUAKES_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
export const EARTHQUAKE_MAX_AGE_HOURS = 6;

/** Launches to orbit, the newest first. Without a key it allows 15 questions an hour, and we ask 2. */
export const LAUNCHES_URL = 'https://ll.thespacedevs.com/2.3.0/launches/previous/?limit=10&mode=list&include_suborbital=false';
/** Longer than for news: whether a launch went well is sometimes known only a day later. */
export const LAUNCH_MAX_AGE_HOURS = 48;
