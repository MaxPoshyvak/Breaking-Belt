'use client';

import { useMutation } from '@tanstack/react-query';
import { userService } from '@/entities/user';
import { errorCodeOf } from '@/shared/api/apiClient';
import { endSession } from '@/shared/api/session';

/** Ends the session here and everywhere. With `remove` the account and the factory are deleted too. */
export const useLeave = () => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: async (how: 'signOut' | 'remove') => {
            await (how === 'remove' ? userService.remove() : userService.signOutEverywhere());
            await endSession();
            // Nothing of the old player may stay on the page.
            window.location.reload();
        },
    });
    return { leave: mutate, isPending, errorCode: error && errorCodeOf(error) };
};
