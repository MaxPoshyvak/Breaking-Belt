const KEY = 'breaking-belt:away-shown';
/** For browsers that do not let the page store anything. */
let shownHere = 0;

/** True only for the first call with this report, also across tabs and reloads. */
export const isNewReport = ({ until }: { until: number }): boolean => {
    if (until <= shownHere) return false;
    shownHere = until;
    try {
        if (until <= Number(localStorage.getItem(KEY))) return false;
        localStorage.setItem(KEY, String(until));
    } catch {
        // Then this tab alone remembers it.
    }
    return true;
};
