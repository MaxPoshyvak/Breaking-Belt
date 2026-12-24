import { expect, test } from 'bun:test';
import { isFilterAllowed, typesOf } from '@my-app/engine';
import { FILTER_TYPES, type LineFilter } from '@my-app/types';
import { isSameFilter, pickSource, pickType, setWords } from '@/features/set-filter/model/choice';

const wikipedia: LineFilter = { kind: 'source', source: 'wikipedia' };

test('the first two levels replace the choice', () => {
    expect(pickSource(wikipedia, 'ai', 1)).toEqual({ kind: 'source', source: 'ai' });
    expect(pickType(wikipedia, 'hot_topic', 2)).toEqual({ kind: 'type', type: 'hot_topic' });
    expect(pickSource({ kind: 'type', type: 'hot_topic' }, 'wikipedia', 2)).toEqual(wikipedia);
});

test('the third level adds and takes away', () => {
    const two = pickType({ kind: 'type', type: 'hot_topic' }, 'edit', 3);
    expect(two).toEqual({ kind: 'custom', types: ['edit', 'hot_topic'], keywords: [] });
    expect(pickType(two, 'hot_topic', 3)).toEqual({ kind: 'type', type: 'edit' });
    const all = pickSource(two, 'wikipedia', 3);
    expect(all).toEqual(wikipedia);
    expect(typesOf(pickSource(all, 'wikipedia', 3))).toEqual([]);
    expect(typesOf(pickSource(all, 'ai', 3))).toEqual([...typesOf(wikipedia), 'ai_news']);
});

test('words stay when the types change, and without words the filter is simple again', () => {
    const words = setWords(wikipedia, ['Kyiv']);
    expect(words).toEqual({ kind: 'custom', types: [...typesOf(wikipedia)], keywords: ['Kyiv'] });
    expect(pickType(words, 'edit', 3)).toMatchObject({ keywords: ['Kyiv'] });
    expect(setWords(words, [])).toEqual(wikipedia);
});

test('a press never makes a filter that the level does not allow', () => {
    for (const level of [2, 3]) for (const type of FILTER_TYPES) expect(isFilterAllowed(pickType(wikipedia, type, level), level)).toBe(true);
    expect(isFilterAllowed(pickSource(wikipedia, 'earth', 1), 1)).toBe(true);
});

test('an old filter written in another way is the same filter', () => {
    expect(isSameFilter({ kind: 'custom', types: ['hot_topic', 'edit'], keywords: [] }, { kind: 'custom', types: ['edit', 'hot_topic'], keywords: [] })).toBe(true);
    expect(isSameFilter({ kind: 'custom', types: ['edit'], keywords: [] }, { kind: 'type', type: 'edit' })).toBe(true);
    expect(isSameFilter({ kind: 'custom', types: ['edit'], keywords: ['cat'] }, { kind: 'type', type: 'edit' })).toBe(false);
});
