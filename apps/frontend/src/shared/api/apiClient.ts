import { errorResponseSchema, type ErrorCode, type SuccessResponse } from '@my-app/types';
import { getSession } from 'next-auth/react';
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

export const errorCodeOf = (error: Error): ErrorCode => (error instanceof ApiError ? error.code : 'INTERNAL_ERROR');

export const apiUrl = (path: string): string => `${env.NEXT_PUBLIC_API_URL}${path}`;

interface Options extends RequestInit {
    /** Sends the access token of the current player. NextAuth renews it when it is old. */
    asPlayer?: boolean;
}

export const apiClient = async <T>(path: string, { asPlayer = false, ...options }: Options = {}): Promise<T> => {
    const headers = new Headers(options.headers);
    if (asPlayer) {
        const session = await getSession();
        if (!session) throw new ApiError('UNAUTHORIZED', 'There is no session');
        headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
    if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');

    let response: Response;
    try {
        response = await fetch(apiUrl(path), { ...options, headers });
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
