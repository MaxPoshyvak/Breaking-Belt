import { expect, test } from 'bun:test';
import { isSourceUrl, wikiLanguage } from './event';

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

test('every Wikipedia has a name for its language, also the ones with unusual ids', () => {
    expect(wikiLanguage('ukwiki', 'en')).toBe('Ukrainian');
    expect(wikiLanguage('be_x_oldwiki', 'en')).toBe('Belarusian');
    expect(wikiLanguage('zh_yuewiki', 'uk').toLowerCase()).toBe('кантонська');
    // A code that is not valid at all.
    expect(wikiLanguage('a_b_cwiki', 'en')).toBe('a-b-c');
});
