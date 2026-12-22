import { z } from 'zod';

/** `GET /health`. Answers 503 with `BELT_STOPPED` when the worker has been silent for too long. */
export const healthSchema = z.object({
    lastSlotAt: z.number().int(),
});
export type Health = z.infer<typeof healthSchema>;
