import { expect, test } from 'bun:test';
import { seasonAt } from '../src/shared/lib/season';

test('the New Year look goes over the end of the year and is the same for everybody', () => {
    const at = (day: string) => seasonAt(Date.parse(day));
    expect(at('2026-12-19T23:59:59Z')).toBeNull();
    expect(at('2026-12-20T00:00:00Z')).toBe('newYear');
    expect(at('2027-01-01T12:00:00Z')).toBe('newYear');
    expect(at('2027-01-10T23:59:59Z')).toBe('newYear');
    expect(at('2027-01-11T00:00:00Z')).toBeNull();
    expect(at('2027-07-01T00:00:00Z')).toBeNull();
});
