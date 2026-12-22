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

test('a long wait does not make the arm slower: it comes back in its usual time and then waits over the belt', () => {
    const next = caught(COOLDOWN * 5);
    const back = SWING_MS + COOLDOWN * 1.5;
    expect(armTarget(caught(0), next, back / 2, COOLDOWN).position).toBeGreaterThan(0.3);
    for (let now = back; now < next.at; now += FRAME) expect(armTarget(caught(0), next, now, COOLDOWN).position).toBeLessThan(0.05);
});

test('a resting arm stays over its own line until just before its next box', () => {
    const next = caught(COOLDOWN * 5);
    expect(armTarget(caught(0), null, COOLDOWN * 4, COOLDOWN, true).position).toBe(1);
    expect(armTarget(null, null, COOLDOWN * 4, COOLDOWN, true).position).toBe(1);
    expect(armTarget(caught(0), next, COOLDOWN * 3, COOLDOWN, true).position).toBe(1);
    expect(armTarget(caught(0), next, next.at - 1, COOLDOWN, true).position).toBeLessThan(0.05);
    expect(armTarget(caught(0), null, SWING_MS / 2, COOLDOWN, true).holds).not.toBeNull();
});
