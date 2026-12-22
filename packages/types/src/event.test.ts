import { expect, test } from 'bun:test';
import { isSourceUrl } from './event';

test('accepts known sources and their subdomains', () => {
    expect(isSourceUrl('https://uk.wikipedia.org/wiki/%D0%9A%D0%B8%D1%97%D0%B2')).toBe(true);
    expect(isSourceUrl('https://www.anthropic.com/news/claude')).toBe(true);
});

test.each([
    'http://en.wikipedia.org/wiki/Kyiv',
    'javascript:alert(1)',
    'https://wikipedia.org.evil.example/wiki/Kyiv',
    'https://evilwikipedia.org/',
    'https://user@openai.com/',
    'https://openai.com:8443/',
    'not a url',
])('rejects %s', (url) => {
    expect(isSourceUrl(url)).toBe(false);
});
