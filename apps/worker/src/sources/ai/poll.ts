import {
    hackerNewsSearchSchema,
    hackerNewsStorySchema,
    isSourceUrl,
    newEventSchema,
    type AiSource,
} from '@my-app/types';
import { FEEDS, HACKER_NEWS_MIN_POINTS, HACKER_NEWS_URL, STORY_MAX_AGE_HOURS, type Feed } from '../../config/sources';
import { fetchText } from '../../lib/fetch-text';
import { errorText, log } from '../../lib/log';
import { outages } from '../../lib/outages';
import type { FoundStories, Story } from '../story';
import { classifyStory, isAboutAi } from './classify';
import { parseFeed } from './parse-feed';
import { storyKey } from './story-key';

const HOUR_MS = 3_600_000;

/** `page` is where the box card leads. It differs from `link` when the story lives on a site we don't link to. */
const toStory = (source: AiSource, title: string, link: string, page: string, occurredAt: Date): Story | null => {
    const event = newEventSchema.safeParse({
        type: classifyStory(title, link),
        source,
        title: title.slice(0, 300),
        url: page,
        occurredAt,
        meta: {},
    });
    return event.success ? { event: event.data, key: storyKey(link) } : null;
};

export const storiesFromFeed = (feed: Feed, xml: string, now: number): FoundStories => {
    const { items, bad } = parseFeed(xml);
    const fresh = items.filter(({ publishedAt }) => {
        const age = now - publishedAt.getTime();
        return age < STORY_MAX_AGE_HOURS * HOUR_MS && age > -HOUR_MS;
    });
    const stories = fresh.map((item) => toStory(feed.source, item.title, item.link, item.link, item.publishedAt));
    const good = stories.filter((story) => story !== null);
    return { stories: good, bad: bad + stories.length - good.length };
};

export const storiesFromHackerNews = (json: unknown): FoundStories => {
    const { hits } = hackerNewsSearchSchema.parse(json);
    const stories: Story[] = [];
    let bad = 0;
    for (const hit of hits) {
        const parsed = hackerNewsStorySchema.safeParse(hit);
        if (!parsed.success) {
            bad += 1;
            continue;
        }
        const { objectID, title, url, points, created_at_i } = parsed.data;
        if ((points ?? 0) < HACKER_NEWS_MIN_POINTS || !isAboutAi(title)) continue;
        const discussion = `https://news.ycombinator.com/item?id=${objectID}`;
        const link = url ?? discussion;
        const story = toStory(
            'hackernews',
            title,
            link,
            isSourceUrl(link) ? link : discussion,
            new Date(created_at_i * 1000),
        );
        if (story) stories.push(story);
        else bad += 1;
    }
    return { stories, bad };
};

/** Asks every source once. A source that fails is logged and skipped until the next time. */
export const pollStories = async (userAgent: string, now: number): Promise<Story[]> => {
    const since = Math.floor((now - STORY_MAX_AGE_HOURS * HOUR_MS) / 1000);
    const search = new URLSearchParams({
        tags: 'story',
        numericFilters: `created_at_i>${since},points>=${HACKER_NEWS_MIN_POINTS}`,
        hitsPerPage: '200',
    });
    const sources = [
        ...FEEDS.map((feed) => ({
            name: feed.source,
            read: async () => storiesFromFeed(feed, await fetchText(feed.url, userAgent), now),
        })),
        {
            name: 'hackernews',
            read: async () =>
                storiesFromHackerNews(JSON.parse(await fetchText(`${HACKER_NEWS_URL}?${search}`, userAgent))),
        },
    ];
    const results = await Promise.all(
        sources.map(async ({ name, read }) => {
            try {
                const { stories, bad } = await read();
                outages.worked(name);
                if (bad > 0) log.warn('Skipped bad stories', { source: name, bad });
                return stories;
            } catch (error) {
                log.warn('Could not read a source', { source: name, error: errorText(error) });
                outages.failed(name, error);
                return [];
            }
        }),
    );
    return results.flat().sort((a, b) => a.event.occurredAt.getTime() - b.event.occurredAt.getTime());
};
