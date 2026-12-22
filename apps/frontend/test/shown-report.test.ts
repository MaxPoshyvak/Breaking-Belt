import { afterEach, expect, test } from 'bun:test';
import { isNewReport } from '../src/widgets/away-report/lib/shown-report';

const withStorage = (storage: Partial<Storage> | undefined) =>
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
afterEach(() => withStorage(undefined));

test('a report is shown once, also when another tab was first', () => {
    const saved = new Map<string, string>();
    withStorage({ getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => void saved.set(key, value) });
    expect(isNewReport({ until: 100 })).toBe(true);
    expect(isNewReport({ until: 100 })).toBe(false);
    expect(isNewReport({ until: 200 })).toBe(true);
    for (const key of saved.keys()) saved.set(key, '300');
    expect(isNewReport({ until: 300 })).toBe(false);
    expect(isNewReport({ until: 400 })).toBe(true);
});

test('without storage the tab remembers it alone', () => {
    withStorage(undefined);
    expect(isNewReport({ until: 500 })).toBe(true);
    expect(isNewReport({ until: 500 })).toBe(false);
});
