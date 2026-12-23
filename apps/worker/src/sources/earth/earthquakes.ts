import { earthquakeFeedSchema, earthquakeSchema, newEventSchema } from '@my-app/types';
import { EARTHQUAKE_MAX_AGE_HOURS, EARTHQUAKES_URL } from '../../config/sources';
import { fetchText } from '../../lib/fetch-text';
import type { FoundStories } from '../story';

const HOUR_MS = 3_600_000;
const keyOf = (id: string) => `usgs:${id}`;

export const readEarthquakes = (json: unknown, now: number): FoundStories => {
    const found: FoundStories = { stories: [], bad: 0 };
    for (const feature of earthquakeFeedSchema.parse(json).features) {
        const parsed = earthquakeSchema.safeParse(feature);
        if (!parsed.success) {
            found.bad += 1;
            continue;
        }
        const { id, properties } = parsed.data;
        if (properties.type !== 'earthquake' || now - properties.time > EARTHQUAKE_MAX_AGE_HOURS * HOUR_MS) continue;
        const event = newEventSchema.safeParse({
            type: 'earthquake',
            source: 'usgs',
            title: properties.title.slice(0, 300),
            url: properties.url,
            occurredAt: new Date(properties.time),
            meta: {},
        });
        if (!event.success) {
            found.bad += 1;
            continue;
        }
        const others = properties.ids.split(',').filter((other) => other !== '' && other !== id);
        found.stories.push({ event: event.data, key: keyOf(id), alsoKnownAs: others.map(keyOf) });
    }
    // The feed starts with the newest one.
    found.stories.reverse();
    return found;
};

export const pollEarthquakes = async (userAgent: string, now: number): Promise<FoundStories> =>
    readEarthquakes(JSON.parse(await fetchText(EARTHQUAKES_URL, userAgent)), now);
