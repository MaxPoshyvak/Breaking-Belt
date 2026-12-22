import createMiddleware from 'next-intl/middleware';
import { routing } from '@/shared/i18n/routing';

export default createMiddleware(routing);

export const config = {
    // Pages only: no Next.js internals and no files.
    matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
