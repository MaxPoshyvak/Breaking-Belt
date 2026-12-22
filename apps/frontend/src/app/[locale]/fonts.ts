import { Onest, Press_Start_2P, Tiny5 } from 'next/font/google';

export const onest = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font-onest' });
export const pressStart = Press_Start_2P({ weight: '400', subsets: ['latin', 'cyrillic'], variable: '--font-press-start' });
/** Drawn inside the scene, where a similar system font would not help. */
export const tiny5 = Tiny5({
    weight: '400',
    subsets: ['latin', 'cyrillic'],
    variable: '--font-tiny5',
    adjustFontFallback: false,
});
