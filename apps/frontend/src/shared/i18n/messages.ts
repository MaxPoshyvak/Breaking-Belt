import type en from '../../../messages/en.json';
import type { Locale } from './routing';

export type Messages = typeof en;

export const loadMessages = async (locale: Locale): Promise<Messages> =>
    locale === 'uk'
        ? (await import('../../../messages/uk.json')).default
        : (await import('../../../messages/en.json')).default;
