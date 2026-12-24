'use client';

import { init } from 'hubsnag/browser';
import { siteReportOptions } from './options';

// Not in an effect: an error of the very first render must be caught too.
if (typeof window !== 'undefined') {
    const options = siteReportOptions('site');
    if (options) init(options);
}

/** Reports every error of the page that nobody has caught. Draws nothing. */
export const ErrorReporter = () => null;
