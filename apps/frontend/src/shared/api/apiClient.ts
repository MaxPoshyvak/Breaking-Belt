import { errorResponseSchema, type ErrorCode, type SuccessResponse } from '@my-app/types';
import { env } from '@/shared/config/env';

/** `code` is what the user sees, translated. The English message is for logs only. */
export class ApiError extends Error {
    constructor(
        readonly code: ErrorCode,
        message: string,
    ) {
        super(message);
    }
}

export const apiUrl = (path: string): string => `${env.NEXT_PUBLIC_API_URL}${path}`;

export const apiClient = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
    let response: Response;
    try {
        response = await fetch(apiUrl(path), options);
    } catch (error) {
        if (options.signal?.aborted) throw error;
        throw new ApiError('NETWORK_ERROR', 'The API did not answer');
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
        const failure = errorResponseSchema.safeParse(body);
        throw failure.success
            ? new ApiError(failure.data.code, failure.data.error)
            : new ApiError('INTERNAL_ERROR', `HTTP ${response.status}`);
    }
    return (body as SuccessResponse<T>).data;
};
