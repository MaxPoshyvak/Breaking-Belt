import { expect, test } from 'bun:test';
import { classifyStory, isAboutAi } from '../src/sources/ai/classify';
import { parseFeed } from '../src/sources/ai/parse-feed';
import { storiesFromFeed, storiesFromHackerNews } from '../src/sources/ai/poll';
import { storyKey } from '../src/sources/ai/story-key';
import hackerNews from './samples/hacker-news.json';

const sample = (name: string) => Bun.file(new URL(`./samples/${name}`, import.meta.url)).text();
const NOW = Date.UTC(2026, 11, 21, 12);

test.each([
    ['Introducing GPT‑6.2 Cyber and cyber-critical models in Daybreak', 'https://openai.com/index/a'],
    ['Claude Opus 5.6', 'https://www.anthropic.com/news/claude-opus-5-6'],
    ['Introducing Claude Sonnet 5.6', 'https://www.anthropic.com/news/b'],
    ['Gemini 4 Flash is now available', 'https://blog.google/c'],
    ['Announcing Mistral Large 4', 'https://mistral.ai/news/d'],
    ['Introducing o7-mini', 'https://openai.com/index/e'],
    ['Mistral 5. Nano and Flash', 'https://mistral.ai/news/mistral-5/'],
    ['Lyria 4: Evolving music generation into co-production', 'https://deepmind.google/blog/lyria-4/'],
    ['Introducing: Devstral 2 and Mistral Vibe CLI.', 'https://mistral.ai/news/devstral-2'],
    ['Gemini 4 Carbon is now available', 'https://deepmind.google/blog/carbon/'],
])('release: %s', (title, link) => {
    expect(classifyStory(title, link)).toBe('ai_release');
});

test.each([
    ['Hebbia gets the right answer in 40% fewer steps with GPT-6.3', 'https://openai.com/a'],
    ['Introducing OpenAI Voyager', 'https://openai.com/b'],
    ['Introducing Claude for Education', 'https://www.anthropic.com/news/c'],
    ['Introducing computer use in Gemini 3.5 Flash', 'https://deepmind.google/blog/computer-use/'],
    ['GPT-6.2 system card', 'https://openai.com/d'],
    ['How we launched GPT-6', 'https://openai.com/e'],
    ['OpenAI releases GPT-6.2', 'https://techcrunch.com/f'],
    ['Introducing GPT-7', 'https://openai.com.evil.example/g'],
])('news: %s', (title, link) => {
    expect(classifyStory(title, link)).toBe('ai_news');
});

test('AI words match whole words only', () => {
    expect(isAboutAi('Ask HN: Which AI tools do you use?')).toBe(true);
    expect(isAboutAi('GPT-6 in practice')).toBe(true);
    expect(isAboutAi('He said the rain in Spain')).toBe(false);
});

test('reads RSS: fresh stories only, bad ones are counted', async () => {
    const { stories, bad } = storiesFromFeed({ source: 'openai', url: '' }, await sample('openai.xml'), NOW);
    expect(stories.map(({ event }) => [event.type, event.title])).toEqual([
        ['ai_release', 'Introducing GPT‑6.2 Cyber and cyber-critical models in Daybreak'],
        ['ai_news', 'Hebbia gets the right answer in 40% fewer steps with GPT-6.3'],
        ['ai_news', 'Safety & trust update'],
    ]);
    expect(bad).toBe(1);
});

test('reads Atom', async () => {
    expect(parseFeed(await sample('atom.xml')).items).toEqual([
        {
            title: 'A small language model',
            link: 'https://huggingface.co/blog/small',
            publishedAt: new Date('2026-12-21T09:30:00Z'),
        },
    ]);
});

test('a page that is not a feed is an error', () => {
    expect(() => parseFeed('<html><body>Blocked</body></html>')).toThrow();
});

test('Hacker News: a Claude release is caught, unknown sites open the discussion', () => {
    const { stories, bad } = storiesFromHackerNews(hackerNews);
    expect(stories.map(({ event }) => [event.type, event.title, event.url])).toEqual([
        ['ai_release', 'Claude Opus 5.6', 'https://www.anthropic.com/news/claude-opus-5-6?utm_source=hn'],
        ['ai_news', 'Why I stopped using LLMs', 'https://news.ycombinator.com/item?id=102'],
        ['ai_news', 'Ask HN: Which AI tools do you use?', 'https://news.ycombinator.com/item?id=103'],
    ]);
    expect(bad).toBe(1);
});

test('the same page has one key, different pages have different keys', () => {
    const key = storyKey('https://openai.com/index/gpt');
    expect(storyKey('http://www.openai.com/index/gpt/?utm_source=hn#top')).toBe(key);
    expect(storyKey('https://openai.com/index/gpt-2')).not.toBe(key);
    expect(storyKey('https://news.ycombinator.com/item?id=1')).not.toBe(storyKey('https://news.ycombinator.com/item?id=2'));
});
