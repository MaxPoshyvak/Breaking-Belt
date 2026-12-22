import { expect, test } from 'bun:test';
import { BIG_EDIT_MIN_BYTES, HOT_TOPIC } from '@my-app/engine';
import { WIKIS } from '../src/config/sources';
import { classifyChange } from '../src/sources/wikipedia/classify';
import { HotTopics } from '../src/sources/wikipedia/hot-topics';
import samples from './samples/wikimedia.json';

const classify = (change: unknown, hotTopics = new HotTopics()) =>
    classifyChange(JSON.stringify(change), WIKIS, hotTopics);

const typesOf = (change: unknown, hotTopics?: HotTopics) => {
    const result = classify(change, hotTopics);
    return result.status === 'ok' ? result.events.map((event) => event.type) : result.status;
};

test('saved events get the right type', () => {
    expect(typesOf(samples.edit)).toEqual(['edit']);
    expect(typesOf(samples.big)).toEqual(['big_edit']);
    expect(typesOf(samples.new)).toEqual(['new_article']);
});

test('bots, other namespaces, log entries and other wikis are ignored', () => {
    for (const sample of [samples.bot, samples.talk, samples.log, samples.wikidata]) {
        expect(typesOf(sample)).toBe('ignored');
    }
    expect(typesOf({ ...samples.edit, meta: { ...samples.edit.meta, domain: 'canary' } })).toBe('ignored');
});

test('a big edit starts exactly at the limit, and removing text is a small edit', () => {
    const grow = (bytes: number) => ({ ...samples.edit, length: { old: 5000, new: 5000 + bytes } });
    expect(typesOf(grow(BIG_EDIT_MIN_BYTES))).toEqual(['big_edit']);
    expect(typesOf(grow(BIG_EDIT_MIN_BYTES - 1))).toEqual(['edit']);
    expect(typesOf(grow(-4000))).toEqual(['edit']);
});

test('a broken event is reported, never thrown', () => {
    expect(classifyChange('{"type":', WIKIS, new HotTopics()).status).toBe('bad');
    expect(typesOf(null)).toBe('bad');
    expect(typesOf({ ...samples.edit, length: undefined })).toBe('bad');
});

test('editor names and comments never leave the classifier', () => {
    const secret = { ...samples.edit, user: 'SecretEditor', comment: 'SecretComment' };
    expect(JSON.stringify(classify(secret))).not.toContain('Secret');
});

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 22);

test('an article becomes hot after enough different editors, once in six hours', () => {
    const topics = new HotTopics();
    for (let i = 1; i < HOT_TOPIC.editors; i++) {
        expect(topics.add('a', `editor ${i}`, START + i * MINUTE)).toBeNull();
        expect(topics.add('a', 'editor 1', START + i * MINUTE)).toBeNull();
    }
    expect(topics.add('a', 'one more', START + 10 * MINUTE)).toBe(HOT_TOPIC.editors);
    expect(topics.add('a', 'and one more', START + 11 * MINUTE)).toBeNull();

    const later = START + 10 * MINUTE + HOT_TOPIC.repeatHours * 60 * MINUTE;
    for (let i = 1; i < HOT_TOPIC.editors; i++) expect(topics.add('a', `editor ${i}`, later)).toBeNull();
    expect(topics.add('a', 'last', later)).toBe(HOT_TOPIC.editors);
});

test('an article that was hot before a restart does not become hot again too early', () => {
    const topics = new HotTopics();
    topics.remember('a', START);
    for (let i = 1; i <= HOT_TOPIC.editors; i++) expect(topics.add('a', `editor ${i}`, START + MINUTE)).toBeNull();
    for (let i = 1; i < HOT_TOPIC.editors; i++) expect(topics.add('b', `editor ${i}`, START + MINUTE)).toBeNull();
    expect(topics.add('b', 'last', START + MINUTE)).toBe(HOT_TOPIC.editors);
});

test('editors from more than an hour ago do not count', () => {
    const topics = new HotTopics();
    for (let i = 0; i < 12; i++) expect(topics.add('a', `editor ${i}`, START + i * 20 * MINUTE)).toBeNull();
});
