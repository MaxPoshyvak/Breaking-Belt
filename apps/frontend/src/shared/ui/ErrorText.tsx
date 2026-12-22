'use client';

import type { ErrorCode } from '@my-app/types';
import { useTranslations } from 'next-intl';

export const ErrorText = ({ code }: { code: ErrorCode | null }) => {
    const t = useTranslations('error');
    return (
        <p role="alert" className="font-semibold text-alarm empty:hidden">
            {code && t(code)}
        </p>
    );
};
