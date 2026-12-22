export interface LocalTime {
    /** YYYY-MM-DD */
    day: string;
    hour: number;
}

/** Day and hour on the clock of the player. */
export const localTime = (at: Date, timeZone: string): LocalTime => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(at);
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)!.value;
    return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
};
