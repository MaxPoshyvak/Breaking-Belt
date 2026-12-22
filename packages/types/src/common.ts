import { z } from 'zod';

/** Stable codes the frontend translates. The English `error` text is a fallback and is for logs. */
export const errorCodeSchema = z.enum([
    'VALIDATION_FAILED',
    'EVENT_NOT_FOUND',
    'BELT_STOPPED',
    'NOT_FOUND',
    'UNAUTHORIZED',
    'FORBIDDEN',
    'CONFLICT',
    'RATE_LIMITED',
    'INTERNAL_ERROR',
    // The client itself could not reach the API or understand the answer.
    'NETWORK_ERROR',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export interface SuccessResponse<T> {
    success: true;
    data: T;
}

export const errorResponseSchema = z.object({
    success: z.literal(false),
    error: z.string(),
    statusCode: z.number().int(),
    code: errorCodeSchema,
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
