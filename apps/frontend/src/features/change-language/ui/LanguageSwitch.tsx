'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSwitchLocale } from '@/shared/i18n/LocaleProvider';
import { routing } from '@/shared/i18n/routing';
import { Button } from '@/shared/ui/Button';

export const LanguageSwitch = ({ labelId }: { labelId: string }) => {
    const current = useLocale();
    const switchLocale = useSwitchLocale();
    const t = useTranslations('language');
    return (
        <div role="group" aria-labelledby={labelId} className="flex gap-2">
            {routing.locales.map((locale) => (
                <Button
                    key={locale}
                    lang={locale}
                    aria-pressed={locale === current}
                    onClick={() => void switchLocale(locale)}
                >
                    {t(locale)}
                </Button>
            ))}
        </div>
    );
};
