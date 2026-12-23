import { launchListSchema, launchSchema, newEventSchema } from '@my-app/types';
import { LAUNCH_MAX_AGE_HOURS, LAUNCHES_URL } from '../../config/sources';
import { fetchText } from '../../lib/fetch-text';
import type { FoundStories } from '../story';

const HOUR_MS = 3_600_000;
/** Launch Library calls it "Launch Successful". A failed launch is not a gift. */
const SUCCESS = 3;

export const readLaunches = (json: unknown, now: number): FoundStories => {
    const found: FoundStories = { stories: [], bad: 0 };
    for (const result of launchListSchema.parse(json).results) {
        const parsed = launchSchema.safeParse(result);
        if (!parsed.success) {
            found.bad += 1;
            continue;
        }
        const { id, name, slug, net, status } = parsed.data;
        // A launch that is not finished yet comes again next time.
        if (status.id !== SUCCESS || now - net.getTime() > LAUNCH_MAX_AGE_HOURS * HOUR_MS) continue;
        const event = newEventSchema.safeParse({
            type: 'rocket_launch',
            source: 'launch_library',
            title: name.slice(0, 300),
            url: `https://spacelaunchnow.app/launch/${slug}/`,
            occurredAt: net,
            meta: {},
        });
        if (event.success) found.stories.push({ event: event.data, key: `launch:${id}` });
        else found.bad += 1;
    }
    found.stories.reverse();
    return found;
};

export const pollLaunches = async (userAgent: string, now: number): Promise<FoundStories> =>
    readLaunches(JSON.parse(await fetchText(LAUNCHES_URL, userAgent)), now);
