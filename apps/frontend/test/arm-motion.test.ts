import { expect, test } from 'bun:test';
import type { Catch } from '@my-app/engine';
import { armTarget, stepArm, SWING_MS } from '../src/widgets/factory-scene/lib/arm-motion';

const COOLDOWN = 12_000;
const FRAME = 250;
const caught = (at: number): Catch => ({ slotAt: at, at, line: 1, eventId: 1, type: 'edit', to: 'warehouse', steps: [], stored: null });

test('the arm never stands still between two boxes, and is at the belt when the next one comes', () => {
    const last = caught(0);
    const next = caught(COOLDOWN);
    let position = 0;
    for (let now = 0; now < COOLDOWN; now += FRAME) {
        const before = position;
        position = stepArm(position, armTarget(last, next, now, COOLDOWN), FRAME / 1000);
        if (now > 0) expect(position, `at ${now} ms`).not.toBe(before);
    }
    expect(position).toBeLessThan(0.05);
});

test('the box is in the claw only on the way to the line', () => {
    expect(armTarget(caught(0), null, SWING_MS - 1, COOLDOWN).holds).not.toBeNull();
    expect(armTarget(caught(0), null, SWING_MS, COOLDOWN).holds).toBeNull();
});
