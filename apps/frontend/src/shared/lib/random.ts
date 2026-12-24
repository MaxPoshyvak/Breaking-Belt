const RANGE = 2147483647;

/** Repeatable random numbers from 0 to 1: the same seed gives the same picture or sound. */
export const createRandom = (seed: number) => {
    // A seed below zero, as for a picture that starts to the left of the edge, would give numbers below zero.
    let state = seed < 0 ? (seed % RANGE) + RANGE : seed;
    return () => {
        state = (state * 48271) % RANGE;
        return state / RANGE;
    };
};
