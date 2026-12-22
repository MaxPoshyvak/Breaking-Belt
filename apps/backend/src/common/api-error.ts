import type { ErrorCode } from '@my-app/types';

/** Body for a Nest exception: `throw new NotFoundException(apiError('EVENT_NOT_FOUND', 'Event not found'))`. */
export const apiError = (code: ErrorCode, message: string) => ({ code, message });
