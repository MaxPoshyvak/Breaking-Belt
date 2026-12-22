import { setRequestLocale } from 'next-intl/server';
import type { Locale } from '@/shared/i18n/routing';
import { Game } from './Game';

const HomePage = async ({ params }: { params: Promise<{ locale: string }> }) => {
    setRequestLocale((await params).locale as Locale);
    return <Game />;
};

export default HomePage;
