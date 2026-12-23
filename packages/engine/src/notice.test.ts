import { describe, expect, test } from 'bun:test';
import type { EventType, LineFilter } from '@my-app/types';
import { buyMachine, moveMachine } from './build';
import { digestTypes, isWorthNotice } from './notice';
import { settle } from './settle';
import { makeBelt, makeFactory, makeLine, START } from './testing';

const WIKIPEDIA: LineFilter = { kind: 'source', source: 'wikipedia' };
const AI: LineFilter = { kind: 'source', source: 'ai' };
const EARTH: LineFilter = { kind: 'source', source: 'earth' };
const only = (type: 'edit' | 'hot_topic'): LineFilter => ({ kind: 'type', type });
const words = (...keywords: string[]): LineFilter => ({ kind: 'custom', types: ['edit', 'ai_news'], keywords });
/** One line for each filter. The numbers are the lines that have a notifier. */
const factoryOf = (filters: LineFilter[], ...notifiers: number[]) =>
    makeFactory({
        lines: filters.map((filter, index) => makeLine(index + 1, filter)),
        machines: notifiers.map((line) => ({ kind: 'notifier', line, slot: 1 })),
    });
const box = (type: EventType, title = 'Kyiv') => ({ type, title });

describe('which boxes are worth a message', () => {
    test('only what the filter of a line with a notifier lets through', () => {
        expect(isWorthNotice(factoryOf([only('hot_topic')], 1), box('hot_topic'))).toBe(true);
        expect(isWorthNotice(factoryOf([only('hot_topic')], 1), box('ai_news'))).toBe(false);
        expect(isWorthNotice(factoryOf([only('hot_topic'), AI], 1), box('ai_news'))).toBe(false);
        expect(isWorthNotice(factoryOf([only('hot_topic')]), box('hot_topic'))).toBe(false);
    });

    test('frequent types only with keywords', () => {
        expect(isWorthNotice(factoryOf([only('edit')], 1), box('edit'))).toBe(false);
        expect(isWorthNotice(factoryOf([WIKIPEDIA], 1), box('new_article'))).toBe(false);
        expect(isWorthNotice(factoryOf([EARTH], 1), box('earthquake'))).toBe(false);
        expect(isWorthNotice(factoryOf([words('київ')], 1), box('edit', 'Історія Києва і Київ'))).toBe(true);
        expect(isWorthNotice(factoryOf([words('prague')], 1), box('edit'))).toBe(false);
        expect(isWorthNotice(factoryOf([words('prague')], 1), box('ai_news'))).toBe(false);
    });

    test('a rare box: the notifier of the line that takes it, whatever the keywords', () => {
        expect(isWorthNotice(factoryOf([words('nothing')], 1), box('ai_release'))).toBe(true);
        expect(isWorthNotice(factoryOf([AI, AI], 2), box('ai_release'))).toBe(true);
        expect(isWorthNotice(factoryOf([AI, AI], 1), box('ai_release'))).toBe(false);
        expect(isWorthNotice(factoryOf([AI, WIKIPEDIA], 1), box('ai_release'))).toBe(true);
        expect(isWorthNotice(factoryOf([WIKIPEDIA], 1), box('ai_release'))).toBe(false);
        expect(isWorthNotice(factoryOf([EARTH], 1), box('rocket_launch'))).toBe(true);
    });

    test('the evening list counts frequent types without keywords', () => {
        expect(digestTypes(factoryOf([WIKIPEDIA], 1))).toEqual(['edit', 'big_edit', 'new_article']);
        expect(digestTypes(factoryOf([EARTH], 1))).toEqual(['earthquake']);
        expect(digestTypes(factoryOf([only('edit'), words('kyiv')], 1, 2))).toEqual(['edit']);
        expect(digestTypes(factoryOf([words('kyiv')], 1))).toEqual([]);
        expect(digestTypes(factoryOf([WIKIPEDIA]))).toEqual([]);
    });
});

describe('the notifier on a line', () => {
    const start = makeFactory({ lines: [makeLine(1, WIKIPEDIA), makeLine(2, WIKIPEDIA)] });

    test('is free, needs filter level 2, one on a line', () => {
        const placed = buyMachine(start, { kind: 'notifier', line: 1, slot: 2 });
        expect(placed.moneyCents).toBe(start.moneyCents);
        expect(() => buyMachine(placed, { kind: 'notifier', line: 1, slot: 3 })).toThrow('NOTIFIER_ON_LINE');
        expect(() => buyMachine(placed, { kind: 'packer', line: 1, slot: 2 })).toThrow('SLOT_TAKEN');
        const simple = makeFactory({ lines: [makeLine(1, WIKIPEDIA, { filterLevel: 1 })] });
        expect(() => buyMachine(simple, { kind: 'notifier', line: 1, slot: 1 })).toThrow('FILTER_LEVEL_TOO_LOW');
    });

    test('changes nothing about what the line catches', () => {
        const belt = makeBelt(Array.from({ length: 60 }, () => 'edit' as const));
        const now = START + 120_000;
        const { machines, ...plain } = settle(start, belt, new Map(), now).state;
        expect(machines).toEqual([]);
        const watched = settle(buyMachine(start, { kind: 'notifier', line: 1, slot: 1 }), belt, new Map(), now).state;
        expect(watched).toMatchObject(plain);
    });

    test('moves without touching the boxes that wait for the packer', () => {
        const state = {
            ...start,
            lines: [makeLine(1, WIKIPEDIA, { packBuffer: { edit: 7 } }), makeLine(2, WIKIPEDIA)],
            machines: [
                { kind: 'packer' as const, line: 1, slot: 1 },
                { kind: 'notifier' as const, line: 1, slot: 2 },
            ],
        };
        const moved = moveMachine(state, { line: 1, slot: 2 }, { line: 2, slot: 1 });
        expect(moved.machines).toEqual([
            { kind: 'packer', line: 1, slot: 1 },
            { kind: 'notifier', line: 2, slot: 1 },
        ]);
        expect(moved.lines[0]!.packBuffer).toEqual({ edit: 7 });
        expect(moved.stacks).toEqual([]);
    });
});
