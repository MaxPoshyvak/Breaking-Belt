/** Repeatable random numbers from 0 to 1: the same seed gives the same picture or sound. */
export const createRandom = (seed: number) => () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
};
