'use client';

import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/apiClient';
import { factoryKeys } from '../api/factory.keys';
import { factoryService } from '../api/factory.service';

/** The museum of somebody, by the address they have shared. */
export const usePublicMuseum = (key: string) =>
    useQuery({
        queryKey: factoryKeys.publicMuseum(key),
        queryFn: ({ signal }) => factoryService.getPublicMuseum(key, signal),
        staleTime: 60_000,
        retry: (failures, error) => failures < 2 && error instanceof ApiError && error.code === 'NETWORK_ERROR',
    });
