import { expect, test } from 'bun:test';
import { Outages } from '../src/lib/outages';

const MINUTE_MS = 60_000;

test('a source is reported once, after an hour without an answer', () => {
    const reports: string[] = [];
    const outages = new Outages(({ message }, { reason }) => reports.push(`${message} (${reason})`));
    for (let minute = 0; minute < 180; minute += 5) outages.failed('usgs', new Error('HTTP 500'), minute * MINUTE_MS);
    expect(reports).toEqual(['No answer for an hour: usgs (HTTP 500)']);
});

test('one answer starts the hour again, and other sources do not matter', () => {
    const reports: string[] = [];
    const outages = new Outages(({ message }) => reports.push(message));
    outages.failed('usgs', 'x', 0);
    outages.failed('wikipedia', 'x', 0);
    outages.worked('usgs');
    outages.failed('usgs', 'x', 50 * MINUTE_MS);
    outages.failed('usgs', 'x', 70 * MINUTE_MS);
    expect(reports).toEqual([]);
    outages.failed('wikipedia', 'x', 70 * MINUTE_MS);
    outages.failed('usgs', 'x', 110 * MINUTE_MS);
    expect(reports).toEqual(['No answer for an hour: wikipedia', 'No answer for an hour: usgs']);
});
