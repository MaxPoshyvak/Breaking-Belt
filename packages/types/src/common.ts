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
    // Accounts.
    'IDENTITY_TAKEN',
    'ALREADY_CONNECTED',
    'LAST_SIGN_IN_METHOD',
    'SIGN_IN_EXPIRED',
    'SIGN_IN_UNAVAILABLE',
    'SIGN_IN_FAILED',
    // Rules of the game.
    'FACTORY_NOT_FOUND',
    'LINE_NOT_FOUND',
    'MACHINE_NOT_FOUND',
    'NOT_ENOUGH_MONEY',
    'MAX_LEVEL',
    'FILTER_LEVEL_TOO_LOW',
    'SLOT_TAKEN',
    'PACKER_ON_LINE',
    'NOTIFIER_ON_LINE',
    'SCANNER_ON_LINE',
    'NO_LINE_BELOW',
    'NO_MACHINE_FILTER',
    'WAREHOUSE_FULL',
    'TRAY_FULL',
    'NOT_ENOUGH_STOCK',
    'NOTHING_TO_SELL',
    'TRUCK_AWAY',
    'TRUCK_TOO_SMALL',
    'ORDER_NOT_FOUND',
    // The museum.
    'NOT_IN_SAFE',
    'NOT_IN_MUSEUM',
    'SAFE_FULL',
    'ACCOUNT_NEEDED',
    'MUSEUM_NOT_FOUND',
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
