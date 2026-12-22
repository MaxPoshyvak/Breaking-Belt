'use client';

import type { ErrorCode } from '@my-app/types';
import { useMutationState, useQueryClient } from '@tanstack/react-query';
import { errorCodeOf } from '@/shared/api/apiClient';
import { factoryKeys } from '../api/factory.keys';
import type { FactoryAction } from '../api/factory.service';

/**
 * Why the last action of this kind has failed. Null when it went well or is still running.
 * It outlives the button: after a sale in another tab the button is gone, but the player must still see why.
 */
export const useActionProblem = (kind: FactoryAction['kind']): { code: ErrorCode | null; forget: () => void } => {
    const cache = useQueryClient().getMutationCache();
    const mutationKey = factoryKeys.action(kind);
    const last = useMutationState({ filters: { mutationKey }, select: ({ state }) => state }).at(-1);
    return {
        code: last?.status === 'error' && last.error ? errorCodeOf(last.error) : null,
        forget: () => cache.findAll({ mutationKey, status: 'error' }).forEach((mutation) => cache.remove(mutation)),
    };
};
