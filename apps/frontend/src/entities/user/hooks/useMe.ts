'use client';

import type { Me } from '@my-app/types';
import { useQuery } from '@tanstack/react-query';
import { userKeys } from '../api/user.keys';
import { userService } from '../api/user.service';

/** The player behind this page. Undefined for a visitor the server does not know yet, and until the answer comes. */
export const useMe = (isSaved: boolean): Me | undefined =>
    useQuery({
        queryKey: userKeys.me(),
        queryFn: ({ signal }) => userService.getMe(signal),
        enabled: isSaved,
        staleTime: 60_000,
        refetchOnWindowFocus: true,
        retry: 2,
    }).data;

/** Whether our bot can write to the player. */
export const canNotify = (me: Me | undefined): boolean => me?.identities.some(({ canMessage }) => canMessage) ?? false;
