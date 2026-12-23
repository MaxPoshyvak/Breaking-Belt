'use client';

import { useQuery } from '@tanstack/react-query';
import { factoryKeys } from '../api/factory.keys';
import { factoryService } from '../api/factory.service';

/** The museum of the player. A visitor the server does not know yet has none. */
export const useMuseum = (isSaved: boolean) =>
    useQuery({
        queryKey: factoryKeys.museum(),
        queryFn: ({ signal }) => factoryService.getMuseum(signal),
        enabled: isSaved,
        staleTime: 60_000,
        retry: 2,
    });
