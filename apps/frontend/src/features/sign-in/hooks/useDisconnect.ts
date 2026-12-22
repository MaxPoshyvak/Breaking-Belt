'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { userKeys, userService } from '@/entities/user';
import { errorCodeOf } from '@/shared/api/apiClient';

export const useDisconnect = () => {
    const client = useQueryClient();
    const { mutate, isPending, error } = useMutation({
        mutationFn: (identityId: string) => userService.disconnect(identityId),
        onSuccess: (me) => client.setQueryData(userKeys.me(), me),
        onError: () => client.invalidateQueries({ queryKey: userKeys.me() }),
    });
    return { disconnect: mutate, isPending, errorCode: error && errorCodeOf(error) };
};
