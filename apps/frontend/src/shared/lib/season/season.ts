/**
 * Holidays that change how the yard looks, and nothing else. To add one, add its days here
 * and draw it where the scenes ask for the season. Days are `month-day` in UTC, both included.
 */
const SEASONS = [{ name: 'newYear', from: '12-20', to: '01-10' }] as const;

export type Season = (typeof SEASONS)[number]['name'];

export const seasonAt = (time: number): Season | null => {
    const day = new Date(time).toISOString().slice(5, 10);
    const found = SEASONS.find(({ from, to }) =>
        // A season may go over the end of the year.
        from <= to ? day >= from && day <= to : day >= from || day <= to,
    );
    return found?.name ?? null;
};
