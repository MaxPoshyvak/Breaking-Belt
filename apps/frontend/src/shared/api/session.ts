import { errorCodeSchema } from '@my-app/types';
import { getSession, signIn, signOut } from 'next-auth/react';
import { ApiError } from './apiClient';

export const hasSession = async (): Promise<boolean> => (await getSession()) !== null;

/** Creates a guest. The factory keeps what it has caught since `openedAt`. */
export const startGuestSession = async (openedAt: number): Promise<void> => {
    const answer = await signIn('guest', { openedAt: String(openedAt), redirect: false });
    if (!answer?.error) return;
    const code = errorCodeSchema.safeParse(answer.code);
    throw new ApiError(code.success ? code.data : 'NETWORK_ERROR', 'Could not create a guest');
};

export const endSession = () => signOut({ redirect: false });
