import { museumKeySchema } from '@my-app/types';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { use } from 'react';
import { LocaleLink } from '@/shared/i18n/navigation';
import type { Locale } from '@/shared/i18n/routing';
import { Plate } from '@/shared/ui/Plate';
import { PublicMuseum } from '@/widgets/museum';

interface Props {
    params: Promise<{ locale: string; key: string }>;
}

const LINK = 'font-semibold text-money underline underline-offset-4';

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
    const locale = (await params).locale as Locale;
    const t = await getTranslations({ locale, namespace: 'museum' });
    const about = { title: `${t('publicTitle')} · Breaking Belt`, description: t('publicText') };
    return {
        ...about,
        openGraph: { ...about, images: [{ url: `/og-${locale}.png`, width: 1200, height: 630, alt: about.description }] },
        // The player shows it to friends, not to search engines.
        robots: { index: false, follow: false },
    };
};

/** Somebody's museum. It opens without signing in and says nothing about the owner. */
const MuseumPage = ({ params }: Props) => {
    const { locale, key } = use(params);
    setRequestLocale(locale as Locale);
    const t = useTranslations('museum');
    if (!museumKeySchema.safeParse(key).success) notFound();
    const other: Locale = locale === 'uk' ? 'en' : 'uk';
    return (
        <main className="mx-auto max-w-240 p-4">
            <Plate className="flex flex-col gap-5 p-6 sm:p-8">
                <h1 className="text-2xl font-semibold">{t('publicTitle')}</h1>
                <p>{t('publicText')}</p>
                <PublicMuseum museumKey={key} />
                <nav className="flex justify-between gap-4">
                    <LocaleLink href="/" className={LINK}>
                        {t('play')}
                    </LocaleLink>
                    <LocaleLink href={`/museum/${key}`} locale={other} hrefLang={other} lang={other} className={LINK}>
                        {t('other')}
                    </LocaleLink>
                </nav>
            </Plate>
        </main>
    );
};

export default MuseumPage;
