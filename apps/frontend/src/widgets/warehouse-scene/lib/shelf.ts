/** Splits the places of one shelf between kinds. Every kind is seen, the first ones get the places that are left. */
export const shareShelf = (counts: readonly number[], places: number): number[] => {
    const shares = counts.map((count) => Math.min(count, 1));
    let free = places - shares.reduce((sum, share) => sum + share, 0);
    return shares.map((share, index) => {
        const more = Math.max(0, Math.min(free, counts[index]! - share));
        free -= more;
        return share + more;
    });
};
