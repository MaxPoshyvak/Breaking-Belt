'use client';

import type { SignInProvider } from '@my-app/types';
import { useMutation } from '@tanstack/react-query';
import { useFactoryStore } from '@/entities/factory';
import { ApiError, errorCodeOf } from '@/shared/api/apiClient';
import { startSignIn } from '../server/start-sign-in';

/** Leaves for the page of a provider. The same player comes back with the same factory. */
export const useSignIn = () => {
    const store = useFactoryStore();
    const { mutate, isPending, error } = useMutation({
        mutationFn: async (provider: SignInProvider) => {
            const answer = await startSignIn({ provider, openedAt: store.openedAt }).catch(() => {
                throw new ApiError('NETWORK_ERROR', 'The site did not answer');
            });
            if ('error' in answer) throw new ApiError(answer.error, 'The sign-in could not start');
            window.location.assign(answer.url);
        },
    });
    return { signIn: mutate, isPending, errorCode: error && errorCodeOf(error) };
};
