import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/** A link that knows about the languages. Use it to lead to a page in the other one. `getPathname` is for an address that is copied. */
export const { Link: LocaleLink, getPathname } = createNavigation(routing);
