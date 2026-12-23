import type { NewEvent } from '@my-app/types';

/** An event that is found by asking a source again and again, so it needs a key to be taken only once. */
export interface Story {
    event: NewEvent;
    key: string;
    /** Other keys of the same event. */
    alsoKnownAs?: string[];
}

export interface FoundStories {
    stories: Story[];
    /** How many were skipped because something in them is wrong. */
    bad: number;
}
