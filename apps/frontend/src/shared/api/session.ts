import { errorCodeSchema, SIGN_IN_PROVIDERS, type SignInProvider } from '@my-app/types';
import { getProviders, getSession, signIn, signOut } from 'next-auth/react';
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

/** Ways to sign in that are set up on this site. */
export const listSignInProviders = async (): Promise<SignInProvider[]> => {
    const found = await getProviders();
    return SIGN_IN_PROVIDERS.filter((provider) => found?.[provider]);
};
