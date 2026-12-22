'use client';

import { NextIntlClientProvider } from 'next-intl';
import { createContext, use, useCallback, useState, type ReactNode } from 'react';
import { loadMessages, type Messages } from './messages';
import { routing, type Locale } from './routing';

const SwitchLocaleContext = createContext<(locale: Locale) => Promise<void>>(async () => undefined);

/** Changes the language of the open page. */
export const useSwitchLocale = () => use(SwitchLocaleContext);

const localizedPath = (path: string, locale: Locale): string => {
    const [first, ...rest] = path.split('/').filter(Boolean);
    const segments = routing.locales.some((known) => known === first) ? rest : [first, ...rest].filter(Boolean);
    return `/${(locale === routing.defaultLocale ? segments : [locale, ...segments]).join('/')}`;
};

interface Props {
    locale: Locale;
    messages: Messages;
    children: ReactNode;
}

/**
 * Keeps the language in the browser. A normal link to `/uk` would build the page again and reset the scene,
 * so the texts are swapped in place, and the address and the cookie follow.
 */
export const LocaleProvider = ({ locale: initialLocale, messages: initialMessages, children }: Props) => {
    const [current, setCurrent] = useState({ locale: initialLocale, messages: initialMessages });

    const switchLocale = useCallback(async (locale: Locale) => {
        const messages = await loadMessages(locale);
        const { name, maxAge } = routing.localeCookie as { name: string; maxAge: number };
        document.cookie = `${name}=${locale}; path=/; max-age=${maxAge}; samesite=lax`;
        document.documentElement.lang = locale;
        document.title = messages.meta.title;
        const { pathname, search } = window.location;
        window.history.replaceState(null, '', localizedPath(pathname, locale) + search);
        setCurrent({ locale, messages });
    }, []);

    return (
        <SwitchLocaleContext value={switchLocale}>
            <NextIntlClientProvider
                locale={current.locale}
                messages={current.messages}
                timeZone={typeof window === 'undefined' ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone}
            >
                {children}
            </NextIntlClientProvider>
        </SwitchLocaleContext>
    );
};
