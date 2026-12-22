import { errorCodeSchema, type ErrorCode } from '@my-app/types';

/** Why the player came back without signing in. NextAuth has its own codes, for example after "Cancel". */
export const signInErrorIn = (search: string): ErrorCode | null => {
    const error = new URLSearchParams(search).get('error');
    return error === null ? null : (errorCodeSchema.safeParse(error).data ?? 'SIGN_IN_FAILED');
};
