import type { InitOptions, SdkEvent } from 'hubsnag';
import { createThrottle } from './throttle';

/** Max's Project Hub. It keeps the errors and writes to Telegram about new ones. */
export const PROJECT_HUB_URL = 'https://project-hub.88-96-34-23.sslip.io/api';

const HIDDEN = '[Filtered]';
/** Shorter values, such as a port, would cut pieces out of ordinary words. */
const MIN_SECRET_LENGTH = 8;
const FROM_EXTENSION = /\b(chrome|moz|safari-web)-extension:\/\//;
/** A browser says this when a page is busy. Nothing is broken. */
const HARMLESS = /^ResizeObserver loop/;

interface Source {
    /** The key of the project in Project Hub. Without it nothing is sent. */
    key: string | undefined;
    url?: string;
    environment?: string;
    release?: string;
    /** Values that must never leave the app, wherever they show up in an error. */
    secrets?: readonly (string | undefined)[];
}

/** Settings of hubsnag, the same for the site, the API and the worker. Null when there is no key. */
export const reportOptions = ({ key, url = PROJECT_HUB_URL, environment, release, secrets = [] }: Source): InitOptions | null => {
    if (!key) return null;
    const hidden = secrets.filter((secret) => secret !== undefined && secret.length >= MIN_SECRET_LENGTH) as string[];
    const isAllowed = createThrottle();
    return {
        apiKey: key,
        endpoint: url,
        environment,
        release,
        beforeSend: (event) => {
            if (HARMLESS.test(event.message) || FROM_EXTENSION.test(event.stack ?? '')) return null;
            const clean = hideSecrets(dropForeignStack(shortenPrisma({ ...event, url: pageOf(event.url) })), hidden);
            return isAllowed(`${clean.type}\n${clean.message}`, Date.now()) ? clean : null;
        },
    };
};

/** The address without what can be private: the query, and the key of a museum page. */
const pageOf = (url: string | null): string | null =>
    url && url.replace(/[?#].*$/, '').replace(/(\/museum\/)[^/]+/, `$1${HIDDEN}`);

/** Prisma puts the whole query with its values into the message. The reason is its last paragraph. */
const shortenPrisma = (event: SdkEvent): SdkEvent => {
    if (!event.type.startsWith('PrismaClient')) return event;
    const message = event.message.trim().split(/\n\s*\n/).at(-1)!.trim();
    const frames = event.stack?.split('\n').filter((line) => /^\s+at /.test(line)) ?? [];
    return { ...event, message, stack: frames.length > 0 ? [`${event.type}: ${message}`, ...frames].join('\n') : null };
};

/**
 * Project Hub tells errors apart by the stack. One that never enters our code is the same for every failed query,
 * so without it the message decides, and a new problem does not hide behind an old one.
 */
const dropForeignStack = (event: SdkEvent): SdkEvent => {
    const frames = event.stack?.split('\n').filter((line) => /^\s+at /.test(line)) ?? [];
    const isForeign = frames.length > 0 && frames.every((line) => /node_modules\/|node:|\bnative\b|<anonymous>/.test(line));
    return isForeign ? { ...event, stack: null } : event;
};

const hideSecrets = (event: SdkEvent, secrets: readonly string[]): SdkEvent => {
    const hide = (text: string) => secrets.reduce((result, secret) => result.replaceAll(secret, HIDDEN), text);
    return {
        ...event,
        message: hide(event.message),
        stack: event.stack && hide(event.stack),
        context: event.context && Object.fromEntries(
            Object.entries(event.context).map(([name, value]) => [name, typeof value === 'string' ? hide(value) : value]),
        ),
    };
};
