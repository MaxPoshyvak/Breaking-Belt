const MINUTE_MS = 60_000;
const MAX_PER_MINUTE = 20;

/**
 * A broken loop can throw the same error many times a second. One report a minute is enough,
 * and all different errors together get a limit too.
 */
export const createThrottle = () => {
    const lastAt = new Map<string, number>();
    return (key: string, now: number): boolean => {
        for (const [other, at] of lastAt) if (now - at >= MINUTE_MS) lastAt.delete(other);
        if (lastAt.has(key) || lastAt.size >= MAX_PER_MINUTE) return false;
        lastAt.set(key, now);
        return true;
    };
};
