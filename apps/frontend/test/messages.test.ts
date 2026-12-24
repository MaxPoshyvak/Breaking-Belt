import { expect, test } from 'bun:test';
import { createTranslator } from 'next-intl';
import en from '../messages/en.json';
import uk from '../messages/uk.json';

type Tree = { [key: string]: string | Tree };

const flatten = (tree: Tree, prefix = ''): [string, string][] =>
    Object.entries(tree).flatMap(([key, value]) =>
        typeof value === 'string' ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
    );
/** Values such as `{count, plural, …}` or `{title}`, without the texts inside plurals. */
const namesIn = (text: string) => [...new Set([...text.matchAll(/\{(\w+)[,}]/g)].map(([, name]) => name))].sort();
const english = new Map(flatten(en));
const ukrainian = new Map(flatten(uk));

test('both languages have the same keys', () => {
    expect([...ukrainian.keys()].sort()).toEqual([...english.keys()].sort());
});

test('no text is empty, and both languages use the same values', () => {
    for (const [key, text] of english) {
        const translated = ukrainian.get(key) ?? '';
        expect(translated.trim(), key).not.toBe('');
        expect(text.trim(), key).not.toBe('');
        expect(namesIn(translated), key).toEqual(namesIn(text));
    }
});

test('plurals and numbers follow the language', () => {
    const t = createTranslator({ locale: 'uk', messages: uk });
    expect(t('event.grew', { bytes: 1 })).toBe('Тексту побільшало на 1 байт.');
    expect(t('event.grew', { bytes: 3 })).toBe('Тексту побільшало на 3 байти.');
    expect(t('event.grew', { bytes: 11 })).toBe('Тексту побільшало на 11 байтів.');
    expect(t('event.grew', { bytes: 12345 })).toBe('Тексту побільшало на 12\u00a0345 байтів.');
    expect([1, 2, 5, 21, 1500].map((count) => t.markup('away.caught', { count, big: (chunks) => chunks }))).toEqual([
        'Руки зловили 1 коробку',
        'Руки зловили 2 коробки',
        'Руки зловили 5 коробок',
        'Руки зловили 21 коробку',
        'Руки зловили 1\u00a0500 коробок',
    ]);
    const e = createTranslator({ locale: 'en', messages: en });
    expect([1, 5].map((count) => e.markup('away.caught', { count, big: (chunks) => chunks }))).toEqual(['The arms caught 1 box', 'The arms caught 5 boxes']);
    expect(e('event.shrank', { bytes: 12345 })).toBe('The text shrank by 12,345 bytes.');
});
