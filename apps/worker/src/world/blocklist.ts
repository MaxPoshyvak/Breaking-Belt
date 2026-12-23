/**
 * Obscene words that hide a title from the belt. Whole words only, so "Scunthorpe" is fine.
 * A stem ends with `*`. Words that are also common names (Dick, Wankel, Kut, Troia) are left out on purpose.
 */
const WORDS = [
    // English
    'fuck*', 'motherfuck*', 'cunt', 'cunts', 'cocksuck*', 'pussy', 'pussies', 'whore', 'whores', 'sluts', 'bitch',
    'bitches', 'shit', 'shits', 'shitty', 'bullshit', 'asshole*', 'blowjob*', 'handjob*', 'cumshot*', 'dildo*',
    'porn', 'porno', 'pornstar*', 'pornograph*', 'gangbang*', 'bukkake', 'nigger*', 'nigga*', 'faggot*',
    'wanker*', 'masturbat*',
    // Ukrainian
    'хуй*', 'хуєв*', 'хуяр*', 'пизд*', 'пізд*', 'єбат*', 'їбат*', 'йобан*', 'єбан*', 'виєб*', 'заєб*',
    'бля', 'бляд*', 'блять', 'курва', 'курви', 'підар*', 'підор*', 'мудак*', 'залуп*', 'порно*', 'мастурб*',
    // Russian
    'хуё*', 'ебат*', 'ебан*', 'ёбан*', 'выеб*', 'заеб*', 'уеб*', 'блядь', 'пидор*', 'пидар*',
    'мастурб*', 'шлюха', 'шлюхи',
    // Czech and Polish
    'kurva', 'kurvy', 'kurwa', 'kurwy', 'píča', 'píči', 'piča', 'kokot', 'kokoti', 'mrdat', 'mrdka', 'zkurv*', 'pizda',
    'chuj', 'chuje', 'jebać', 'jebany', 'pierdol*',
    // German
    'ficken', 'fotze', 'fotzen', 'hurensohn*', 'arschloch*', 'wichser*',
    // French, Spanish, Italian, Portuguese
    'putain', 'enculé*', 'salope', 'salopes', 'connard*', 'puta', 'putas', 'coño', 'follar', 'cazzo', 'cazzi',
    'puttana', 'puttane', 'caralho*', 'buceta*',
    // Dutch, Swedish, Finnish
    'neuken', 'fitta', 'knulla', 'vittu', 'kyrpä',
    // Turkish, Indonesian, Romanian, Hungarian
    'orospu*', 'amcık*', 'siktir*', 'yarrak*', 'kontol', 'memek', 'ngentot*', 'pizdă', 'futut*', 'geci', 'kurvák',
];

const exact = new Set(WORDS.filter((word) => !word.endsWith('*')));
const stems = WORDS.filter((word) => word.endsWith('*')).map((word) => word.slice(0, -1));

export const isObscene = (title: string): boolean => {
    const words = title.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    return words.some((word) => exact.has(word) || stems.some((stem) => word.startsWith(stem)));
};
