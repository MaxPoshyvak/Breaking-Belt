import { meSchema, type Me, type UpdateMeRequest } from '@my-app/types';
import { apiClient } from '@/shared/api/apiClient';

export const userService = {
    getMe: async (signal?: AbortSignal): Promise<Me> =>
        meSchema.parse(await apiClient('/me', { asPlayer: true, signal, cache: 'no-store' })),

    update: async (changes: UpdateMeRequest): Promise<Me> =>
        meSchema.parse(await apiClient('/me', { asPlayer: true, method: 'PATCH', body: JSON.stringify(changes) })),

    disconnect: async (identityId: string): Promise<Me> =>
        meSchema.parse(await apiClient(`/me/identities/${identityId}`, { asPlayer: true, method: 'DELETE' })),

    remove: () => apiClient<null>('/me', { asPlayer: true, method: 'DELETE' }),

    signOutEverywhere: () => apiClient<null>('/auth/logout-all', { asPlayer: true, method: 'POST' }),
};
