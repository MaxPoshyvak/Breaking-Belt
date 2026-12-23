import { z } from 'zod';

/** One launch from Launch Library 2. */
export const launchSchema = z.object({
    id: z.uuid(),
    name: z.string().trim().min(1),
    slug: z.string().regex(/^[a-z0-9-]{1,200}$/),
    /** The moment of the launch. */
    net: z.coerce.date(),
    status: z.object({ id: z.number().int() }),
});
export type Launch = z.infer<typeof launchSchema>;

export const launchListSchema = z.object({ results: z.array(z.unknown()) });
