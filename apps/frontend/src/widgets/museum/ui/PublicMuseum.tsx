'use client';

import { useTranslations } from 'next-intl';
import { usePublicMuseum } from '@/entities/factory';
import { errorCodeOf } from '@/shared/api/apiClient';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Wall } from './Wall';

/** The museum as everybody with the link sees it. */
export const PublicMuseum = ({ museumKey }: { museumKey: string }) => {
    const t = useTranslations('museum');
    const { data, error } = usePublicMuseum(museumKey);
    if (error) return <ErrorText code={errorCodeOf(error)} />;
    if (!data) return <p>{t('loading')}</p>;
    if (data.pictures.length === 0) return <p>{t('publicEmpty')}</p>;
    return <Wall pictures={data.pictures} />;
};
