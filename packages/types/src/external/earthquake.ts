import { z } from 'zod';

/** One earthquake from the GeoJSON feed of USGS. */
export const earthquakeSchema = z.object({
    id: z.string().regex(/^[a-z0-9]{3,40}$/i),
    properties: z.object({
        title: z.string().trim().min(1),
        time: z.number().int().positive(),
        url: z.url({ protocol: /^https$/ }),
        /** All the names of the same earthquake: `,us7000abcd,ak0261234,`. Another network can become the main one later. */
        ids: z.string(),
        /** The feed also has explosions in quarries. */
        type: z.string(),
    }),
});
export type Earthquake = z.infer<typeof earthquakeSchema>;

/** Earthquakes are checked one by one, so a single bad one does not lose the rest. */
export const earthquakeFeedSchema = z.object({ features: z.array(z.unknown()) });
