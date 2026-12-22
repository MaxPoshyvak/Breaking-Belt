import { Onest, Press_Start_2P } from 'next/font/google';
import localFont from 'next/font/local';

export const onest = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font-onest' });
export const pressStart = Press_Start_2P({ weight: '400', subsets: ['latin', 'cyrillic'], variable: '--font-press-start' });
/**
 * Galmuri9, cut down to Latin and Cyrillic. Google Fonts does not have it.
 * Drawn inside the scene, where a similar system font would not help.
 */
export const galmuri = localFont({ src: './Galmuri9.woff2', weight: '400', variable: '--font-galmuri', adjustFontFallback: false });
