import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { QueryProvider } from '@/shared/api/QueryProvider';
import { env } from '@/shared/config/env';
import { LocaleProvider } from '@/shared/i18n/LocaleProvider';
import { loadMessages } from '@/shared/i18n/messages';
import { routing } from '@/shared/i18n/routing';
import { ErrorReporter } from '@/shared/lib/error-reports/ErrorReporter';
import '../globals.css';
import { onest, pressStart, galmuri } from './fonts';

interface Props {
    params: Promise<{ locale: string }>;
}

/** The picture that a messenger shows under a link to the game. */
const CARD = { width: 1200, height: 630 };

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) return {};
    const t = await getTranslations({ locale, namespace: 'meta' });
    const about = { title: t('title'), description: t('description') };
    const site = env.VERCEL_PROJECT_PRODUCTION_URL;
    return {
        ...about,
        metadataBase: new URL(site ? `https://${site}` : 'http://localhost:3000'),
        openGraph: {
            ...about,
            type: 'website',
            siteName: about.title,
            locale: locale === 'uk' ? 'uk_UA' : 'en_US',
            url: locale === routing.defaultLocale ? '/' : `/${locale}`,
            images: [{ url: `/og-${locale}.png`, alt: about.description, ...CARD }],
        },
        twitter: { card: 'summary_large_image' },
    };
};

const LocaleLayout = async ({ params, children }: Props & { children: ReactNode }) => {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) notFound();
    setRequestLocale(locale);
    return (
        // The language can change without a reload, so `lang` may differ from what the server sent.
        <html
            lang={locale}
            className={`${onest.variable} ${pressStart.variable} ${galmuri.variable}`}
            suppressHydrationWarning
        >
            <body>
                <ErrorReporter />
                <LocaleProvider locale={locale} messages={await loadMessages(locale)}>
                    <QueryProvider>{children}</QueryProvider>
                </LocaleProvider>
            </body>
        </html>
    );
};

export default LocaleLayout;
