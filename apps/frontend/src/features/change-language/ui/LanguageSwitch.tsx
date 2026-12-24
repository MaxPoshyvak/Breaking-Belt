'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSwitchLocale } from '@/shared/i18n/LocaleProvider';
import { routing, type Locale } from '@/shared/i18n/routing';
import { Button } from '@/shared/ui/Button';

interface Props {
    labelId: string;
    onSwitch?: (locale: Locale) => void;
}

export const LanguageSwitch = ({ labelId, onSwitch }: Props) => {
    const current = useLocale();
    const switchLocale = useSwitchLocale();
    const t = useTranslations('language');
    return (
        <div role="group" aria-labelledby={labelId} className="flex gap-2">
            {routing.locales.map((locale) => (
                <Button
                    key={locale}
                    lang={locale}
                    className="tile"
                    aria-pressed={locale === current}
                    onClick={() => {
                        void switchLocale(locale);
                        onSwitch?.(locale);
                    }}
                >
                    {t(locale)}
                </Button>
            ))}
        </div>
    );
};
