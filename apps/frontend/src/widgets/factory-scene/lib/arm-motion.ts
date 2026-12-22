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

/** The way back takes a little longer than the pause of the arm, but not more: a slower arm looks broken. */
const LONGEST_WAY_BACK = 1.5;
/** Over the belt it moves a little up and down while it looks for its box. */
const LOOKING = { share: 0.04, everyMs: 3_200 };

/**
 * Where the arm should be. It carries a box quickly and creeps back, so it does not stand still between two boxes that
 * come one after another (docs/style.md, Movement). When the right box is far away, it waits over the main belt.
 * A `resting` arm takes nothing for now: it stays over its own line and does not reach for boxes.
 */
export const armTarget = (last: Catch | null, next: Catch | null, now: number, cooldownMs: number, resting = false): ArmTarget => {
    if (last && now < last.at + SWING_MS) {
        return { position: ease((now - last.at) / SWING_MS), holds: last };
    }
    const put = last ? last.at + SWING_MS : -Infinity;
    const until = next?.at ?? Infinity;
    const longest = cooldownMs * LONGEST_WAY_BACK;
    const from = resting ? Math.max(put, until - longest) : put;
    if (resting && now < from) return { position: 1, holds: null };
    const end = Math.min(until, from + longest);
    if (now < end) return { position: 1 - rusty((now - from) / (end - from)), holds: null };
    const looking = now < until ? (1 - Math.cos(((now - Math.max(end, 0)) / LOOKING.everyMs) * Math.PI * 2)) / 2 : 0;
    return { position: looking * LOOKING.share, holds: null };
};

/** Moves towards the target within one frame. */
export const stepArm = (current: number, target: ArmTarget, seconds: number): number => {
    // With a box in the claw the picture must match the moment exactly.
    if (target.holds) return target.position;
    const step = MAX_SPEED * seconds;
    return Math.min(1, Math.max(0, current + Math.min(step, Math.max(-step, target.position - current))));
};
