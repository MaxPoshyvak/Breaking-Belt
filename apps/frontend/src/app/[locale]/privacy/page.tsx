import { EVENT_KEEP_DAYS, GUEST_KEEP_DAYS } from '@my-app/engine';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { LocaleLink } from '@/shared/i18n/navigation';
import type { Locale } from '@/shared/i18n/routing';
import { Plate } from '@/shared/ui/Plate';

interface Props {
    params: Promise<{ locale: string }>;
}

const AUTHOR = { name: 'MaxPoshyvak', url: 'https://github.com/MaxPoshyvak' };
const LINK = 'font-semibold text-money underline underline-offset-4';

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
    const locale = (await params).locale as Locale;
    const t = await getTranslations({ locale, namespace: 'privacy' });
    return { title: `${t('title')} · Breaking Belt`, description: t('intro') };
};

const PrivacyPage = ({ params }: Props) => {
    const locale = use(params).locale as Locale;
    setRequestLocale(locale);
    const t = useTranslations('privacy');
    const sections = [
        { title: t('guest.title'), text: t('guest.text', { days: GUEST_KEEP_DAYS }) },
        { title: t('account.title'), text: t('account.text') },
        { title: t('telegram.title'), text: t('telegram.text', { days: EVENT_KEEP_DAYS }) },
        { title: t('museum.title'), text: t('museum.text') },
        { title: t('address.title'), text: t('address.text') },
        { title: t('errors.title'), text: t('errors.text') },
        { title: t('cookies.title'), text: t('cookies.text') },
        { title: t('events.title'), text: t('events.text', { days: EVENT_KEEP_DAYS }) },
        { title: t('remove.title'), text: t('remove.text') },
    ];
    const other: Locale = locale === 'uk' ? 'en' : 'uk';
    return (
        <main className="mx-auto max-w-180 p-4">
            <Plate className="flex flex-col gap-5 p-6 sm:p-8">
                <h1 className="text-2xl font-semibold">{t('title')}</h1>
                <p>{t('intro')}</p>
                {sections.map(({ title, text }) => (
                    <section key={title}>
                        <h2 className="text-lg font-semibold">{title}</h2>
                        <p>{text}</p>
                    </section>
                ))}
                <section>
                    <h2 className="text-lg font-semibold">{t('contact.title')}</h2>
                    <p>
                        {t.rich('contact.text', {
                            name: AUTHOR.name,
                            link: (chunks) => (
                                <a href={AUTHOR.url} className={LINK}>
                                    {chunks}
                                </a>
                            ),
                        })}
                    </p>
                </section>
                <nav className="flex justify-between gap-4">
                    <LocaleLink href="/" className={LINK}>
                        {t('back')}
                    </LocaleLink>
                    <LocaleLink href="/privacy" locale={other} hrefLang={other} lang={other} className={LINK}>
                        {t('other')}
                    </LocaleLink>
                </nav>
            </Plate>
        </main>
    );
};

export default PrivacyPage;
