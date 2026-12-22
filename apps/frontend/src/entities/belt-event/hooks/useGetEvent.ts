'use client';

import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/apiClient';
import { beltEventKeys } from '../api/belt-event.keys';
import { beltEventService } from '../api/belt-event.service';

export const useGetEvent = (id: number) =>
    useQuery({
        queryKey: beltEventKeys.detail(id),
        queryFn: ({ signal }) => beltEventService.getById(id, signal),
        staleTime: Infinity,
        retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.code === 'EVENT_NOT_FOUND'),
    });
