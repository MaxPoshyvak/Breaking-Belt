'use client';

import type { Me, UpdateMeRequest } from '@my-app/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent } from 'react';
import { userKeys, userService } from '@/entities/user';
import { errorCodeOf } from '@/shared/api/apiClient';

export const useUpdateMe = () => {
    const client = useQueryClient();
    const { mutate, isPending, error } = useMutation({
        mutationFn: (changes: UpdateMeRequest) => userService.update(changes),
        onSuccess: (me) => client.setQueryData(userKeys.me(), me),
    });
    return { update: mutate, isPending, errorCode: error && errorCodeOf(error) };
};

/** After the first sign-in the account gets the language and the time zone of this browser, for Telegram. */
export const useFillMe = (me: Me | undefined) => {
    const locale = useLocale();
    const { update } = useUpdateMe();
    const isNew = me !== undefined && !me.isGuest && (me.locale === null || me.timezone === null);
    const fill = useEffectEvent(() =>
        update({
            locale: me?.locale ?? locale,
            timezone: me?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
    );
    useEffect(() => {
        if (isNew) fill();
    }, [isNew]);
};
