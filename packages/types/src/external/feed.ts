import { z } from 'zod';

/** One item of an RSS or Atom feed, after the XML is read. */
export const feedItemSchema = z.object({
    title: z.string().trim().min(1),
    link: z.url({ protocol: /^https?$/ }),
    publishedAt: z.coerce.date(),
});
export type FeedItem = z.infer<typeof feedItemSchema>;
