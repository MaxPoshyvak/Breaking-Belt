'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';

/** Opens beside the game, so the factory on this page keeps running. */
export const PrivacyLink = () => {
    const t = useTranslations('signIn');
    return (
        <Link href="/privacy" prefetch={false} target="_blank" className="self-start text-sm underline underline-offset-4">
            {t('privacy')}
        </Link>
    );
};
