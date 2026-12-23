'use client';

import type { Museum } from '@my-app/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { factoryKeys, factoryService } from '@/entities/factory';
import { errorCodeOf } from '@/shared/api/apiClient';

/** Opens the museum for everybody who has the link, or closes it again. */
export const useShareMuseum = () => {
    const client = useQueryClient();
    const { mutate, isPending, error } = useMutation<Museum, Error, boolean>({
        mutationKey: factoryKeys.shareMuseum(),
        mutationFn: async (isPublic) => {
            await client.cancelQueries({ queryKey: factoryKeys.museum() });
            return factoryService.shareMuseum(isPublic);
        },
        onSuccess: (museum) => client.setQueryData(factoryKeys.museum(), museum),
    });
    return { share: (isPublic: boolean) => mutate(isPublic), isPending, errorCode: error && errorCodeOf(error) };
};
