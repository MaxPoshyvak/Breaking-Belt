import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Plate } from '@/shared/ui/Plate';

const NotFoundPage = () => {
    const t = useTranslations('notFound');
    return (
        <main className="grid h-dvh place-items-center p-4">
            <Plate className="flex flex-col items-start gap-4 p-6">
                <h1 className="text-2xl font-semibold">{t('title')}</h1>
                {/* The language cookie leads from here to the right version. */}
                <Link href="/" className="font-semibold text-money underline underline-offset-4">
                    {t('back')}
                </Link>
            </Plate>
        </main>
    );
};

export default NotFoundPage;
