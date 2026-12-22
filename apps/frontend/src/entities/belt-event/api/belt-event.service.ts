import { eventCardSchema, recentBeltSchema, type EventCard, type RecentBelt } from '@my-app/types';
import { apiClient, apiUrl } from '@/shared/api/apiClient';

export const beltEventService = {
    streamUrl: () => apiUrl('/belt/stream'),

    getRecent: async (since: number | null, signal?: AbortSignal): Promise<RecentBelt> =>
        recentBeltSchema.parse(await apiClient(since === null ? '/belt/recent' : `/belt/recent?since=${since}`, { signal, cache: 'no-store' })),

    getById: async (id: number, signal?: AbortSignal): Promise<EventCard> =>
        eventCardSchema.parse(await apiClient(`/events/${id}`, { signal })),
};
