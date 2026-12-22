import { z } from 'zod';
import { wikiIdSchema } from '../event';

/**
 * An edit or a new page from https://stream.wikimedia.org/v2/stream/recentchange.
 * The edit comment is left out on purpose. `user` is only for counting different editors: never store or log it.
 */
export const wikimediaChangeSchema = z.object({
    type: z.enum(['edit', 'new']),
    namespace: z.number().int(),
    title: z.string().min(1),
    timestamp: z.number().int().positive(),
    user: z.string().min(1),
    bot: z.boolean(),
    wiki: wikiIdSchema,
    length: z.object({ old: z.number().int().nullish(), new: z.number().int() }),
    revision: z.object({ old: z.number().int().nullish(), new: z.number().int().positive() }),
    meta: z.object({ domain: z.string() }),
});
export type WikimediaChange = z.infer<typeof wikimediaChangeSchema>;

/** The few fields that decide whether an event concerns us at all, read before the full check. */
export const wikimediaHeadSchema = z.object({
    type: z.string(),
    wiki: z.string().optional(),
    namespace: z.number().optional(),
    bot: z.boolean().optional(),
    meta: z.object({ domain: z.string().optional() }),
});
