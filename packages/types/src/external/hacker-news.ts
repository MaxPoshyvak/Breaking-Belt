import { z } from 'zod';

export const hackerNewsStorySchema = z.object({
    objectID: z.string().regex(/^\d+$/),
    title: z.string().trim().min(1),
    url: z.url({ protocol: /^https?$/ }).nullish(),
    points: z.number().int().nullish(),
    created_at_i: z.number().int().positive(),
});
export type HackerNewsStory = z.infer<typeof hackerNewsStorySchema>;

/** Stories are checked one by one, so a single bad one does not lose the rest. */
export const hackerNewsSearchSchema = z.object({ hits: z.array(z.unknown()) });
