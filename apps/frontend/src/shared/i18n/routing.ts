import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
    locales: ['en', 'uk'],
    defaultLocale: 'en',
    // English at `/`, Ukrainian at `/uk`.
    localePrefix: 'as-needed',
    localeCookie: { name: 'NEXT_LOCALE', maxAge: 60 * 60 * 24 * 365 },
});

export type Locale = (typeof routing.locales)[number];
