import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { QueryProvider } from '@/shared/api/QueryProvider';
import { LocaleProvider } from '@/shared/i18n/LocaleProvider';
import { loadMessages } from '@/shared/i18n/messages';
import { routing } from '@/shared/i18n/routing';
import '../globals.css';
import { onest, pressStart, tiny5 } from './fonts';

interface Props {
    params: Promise<{ locale: string }>;
}

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) return {};
    const t = await getTranslations({ locale, namespace: 'meta' });
    return { title: t('title'), description: t('description') };
};

const LocaleLayout = async ({ params, children }: Props & { children: ReactNode }) => {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) notFound();
    setRequestLocale(locale);
    return (
        // The language can change without a reload, so `lang` may differ from what the server sent.
        <html
            lang={locale}
            className={`${onest.variable} ${pressStart.variable} ${tiny5.variable}`}
            suppressHydrationWarning
        >
            <body>
                <LocaleProvider locale={locale} messages={await loadMessages(locale)}>
                    <QueryProvider>{children}</QueryProvider>
                </LocaleProvider>
            </body>
        </html>
    );
};

export default LocaleLayout;
