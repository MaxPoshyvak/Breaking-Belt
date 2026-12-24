'use client';

import { NOTIFIER } from '@my-app/engine';
import type { Me } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import { useId } from 'react';
import { ErrorText } from '@/shared/ui/ErrorText';
import { PixelIcon } from '@/shared/ui/PixelIcon';
import { useUpdateMe } from '../hooks/useUpdateMe';

export const TimezoneSelect = ({ me }: { me: Me }) => {
    const t = useTranslations('account');
    const format = useFormatter();
    const id = useId();
    const { update, isPending, errorCode } = useUpdateMe();
    const current = me.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    // Browsers list only one name for a zone, and the saved one may be the other, such as Europe/Kiev.
    const zones = [...new Set([current, ...Intl.supportedValuesOf('timeZone')])].sort();
    const time = format.dateTime(Date.UTC(2000, 0, 1, NOTIFIER.digestHour), { timeStyle: 'short', timeZone: 'UTC' });
    return (
        <>
            <label htmlFor={id} className="flex items-center gap-3 font-semibold">
                <PixelIcon name="clock" />
                {t('timezone')}
            </label>
            <select
                id={id}
                className="plate w-full px-3 py-2"
                value={current}
                disabled={isPending}
                onChange={(event) => update({ timezone: event.target.value })}
            >
                {zones.map((zone) => (
                    <option key={zone} value={zone}>
                        {zone.replaceAll('_', ' ')}
                    </option>
                ))}
            </select>
            <p className="text-sm">{t('timezoneText', { time })}</p>
            <ErrorText code={errorCode} />
        </>
    );
};
