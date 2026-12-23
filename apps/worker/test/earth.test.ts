import { expect, test } from 'bun:test';
import { readEarthquakes } from '../src/sources/earth/earthquakes';
import { readLaunches } from '../src/sources/earth/launches';
import earthquakes from './samples/earthquakes.json';
import launches from './samples/launches.json';

test('earthquakes: fresh ones only, the oldest first, no quarries, bad ones are counted', () => {
    const { stories, bad } = readEarthquakes(earthquakes, Date.UTC(2026, 11, 22));
    expect(stories.map(({ event, key }) => [event.type, event.source, event.title, key])).toEqual([
        ['earthquake', 'usgs', 'M 3.2 - 11 km W of Houston, Alaska', 'usgs:aka2026zhiamk'],
        ['earthquake', 'usgs', 'M 3.8 - 3 km NE of San Ramon, CA', 'usgs:nc75482216'],
    ]);
    expect(stories[1]!.alsoKnownAs).toEqual(['usgs:us7000u7zl']);
    expect(stories[1]!.event.url).toBe('https://earthquake.usgs.gov/earthquakes/eventpage/nc75482216');
    expect(bad).toBe(2);
});

test('launches: only the ones that went well in the last two days', () => {
    const { stories, bad } = readLaunches(launches, Date.UTC(2026, 11, 22, 22));
    expect(stories.map(({ event }) => [event.type, event.source, event.title])).toEqual([
        ['rocket_launch', 'launch_library', 'Long March 8A | SatNet LEO Group 32'],
        ['rocket_launch', 'launch_library', 'Kuaizhou 1A | CentiSpace-1 Group 07-01 & 02'],
        ['rocket_launch', 'launch_library', 'Starship | Starlink Group 31-3 (Starship Flight 16)'],
    ]);
    expect(stories[0]!.event.url).toMatch(/^https:\/\/spacelaunchnow\.app\/launch\/long-march-8a-[a-z0-9-]+\/$/);
    expect(new Set(stories.map(({ key }) => key)).size).toBe(3);
    expect(bad).toBe(1);
});

test('an answer that is something else is an error', () => {
    expect(() => readEarthquakes({ error: 'busy' }, 0)).toThrow();
    expect(() => readLaunches({ detail: 'Request was throttled.' }, 0)).toThrow();
});
