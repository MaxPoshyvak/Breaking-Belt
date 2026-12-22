import type { Catch } from '@my-app/engine';

/** The way from the main belt to the line, with a box in the claw. */
export const SWING_MS = 900;
/** The arm can hurry when plans change, but it never jumps. Whole ways per second. */
const MAX_SPEED = 1.6;

export interface ArmTarget {
    /** 0 is above the main belt, 1 is above the line. */
    position: number;
    /** The box in the claw. */
    holds: Catch | null;
}

/** Old and rusty: it sticks a little and slips a little, but it always gets there. */
const rusty = (share: number) => share + Math.sin(share * Math.PI * 14) * 0.012;

const ease = (share: number) => share * share * (3 - 2 * share);

/**
 * Where the arm should be. It carries a box quickly and creeps back so slowly that the way back takes the whole
 * time until the next box, so it never stands still between two boxes (docs/style.md, Movement).
 */
export const armTarget = (last: Catch | null, next: Catch | null, now: number, cooldownMs: number): ArmTarget => {
    if (last && now < last.at + SWING_MS) {
        return { position: ease((now - last.at) / SWING_MS), holds: last };
    }
    const from = last ? last.at + SWING_MS : now - cooldownMs;
    const until = next?.at ?? from + cooldownMs;
    if (now >= until || until <= from) return { position: 0, holds: null };
    return { position: 1 - rusty((now - from) / (until - from)), holds: null };
};

/** Moves towards the target within one frame. */
export const stepArm = (current: number, target: ArmTarget, seconds: number): number => {
    // With a box in the claw the picture must match the moment exactly.
    if (target.holds) return target.position;
    const step = MAX_SPEED * seconds;
    return Math.min(1, Math.max(0, current + Math.min(step, Math.max(-step, target.position - current))));
};
