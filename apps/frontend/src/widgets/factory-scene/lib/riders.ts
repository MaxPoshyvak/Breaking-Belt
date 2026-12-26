import type { Catch, Goods, Step } from '@my-app/engine';
import type { HandMade } from '@/entities/factory';
import { SWING_MS } from './arm-motion';
import { DROP_X, MACHINE, type FactoryLayout } from './layout';
import type { LineView, Machine } from './line-view';
import { emergeLift, isPressed, pressDepth, workAt, type Pending } from './work-motion';

/** What a box brings to the line: from the arm, or out of a machine that was filled by hand. */
interface Trip {
    key: number;
    eventId: number;
    /** What it was when it came to the line. */
    goods: Goods;
    line: number;
    /** When it came. */
    at: number;
    steps: readonly Step[];
    /** The machine it comes out of. Null for a box from the arm. */
    from: Step | null;
}

const fromArm = ({ slotAt, eventId, type, line, at, steps }: Catch): Trip => ({
    key: slotAt,
    eventId,
    goods: { type, scanned: false, packed: false },
    line,
    at: at + SWING_MS,
    steps,
    from: null,
});
const fromHand = ({ key, at, steps: [made, ...steps] }: HandMade): Trip => ({
    key,
    eventId: 0,
    goods: made!.goods,
    line: made!.line,
    at,
    steps,
    from: made!,
});

interface Rider {
    trip: Trip;
    /** What it is now. A machine can change it. */
    goods: Goods;
    /** A product of a combiner goes on along the lower line. */
    line: number;
    /** How far it has moved since the arm put it down. */
    way: number;
    /** The next thing that happens to it, from `trip.steps`. */
    step: number;
    /** How long the machine has been working on it, in milliseconds. */
    workedFor: number;
    /** How far it is behind because it stood in a machine. */
    behind: number;
    hasPassedNotifier: boolean;
}

/** What the machines do. The scene adds sound and particles. */
export interface WorkEvents {
    /** A box goes up into the packer or the combiner. */
    onPull: (x: number, y: number) => void;
    /** The press has come down on a finished pack. */
    onPress: (x: number, y: number) => void;
    onScan: (x: number, y: number) => void;
    /** A new product comes out. `y` is the line it comes out on. */
    onCombine: (x: number, y: number) => void;
    /** A machine has made a thing dearer. `goods` is what it is now. */
    onGain: (goods: Goods, x: number, y: number) => void;
}

export type DrawGoods = (goods: Goods, eventId: number, x: number, y: number) => void;

/** A box that was put down jumps a little. */
const HOP = [-2, -1, 0, -1];
const HOP_MS = 60;
/** After it stood in a machine, a box slides forward this much faster until it is back in its place in the row. */
const SLIDE = 0.6;

const KIND_OF = { scan: 'scanner', tray: 'combiner', combine: 'combiner', buffer: 'packer', pack: 'packer' } as const;
const staysInside = (did: Step['did']) => did === 'tray' || did === 'buffer';

/** The boxes on the lines. They go through the machines and can change the line, so no line owns them. */
export class Riders {
    private readonly riders = new Map<number, Rider>();

    constructor(
        private readonly events: WorkEvents,
        private readonly calm: boolean,
        private readonly machineX: FactoryLayout['machineX'],
    ) {}

    private wayTo(slot: number): number {
        return this.machineX(slot) + Math.floor(MACHINE.width / 2) - DROP_X;
    }

    /** `catches` are everything the arms took until `now`, `handMade` what the player has finished. */
    draw(
        catches: readonly Catch[],
        handMade: readonly HandMade[],
        lines: readonly LineView[],
        now: number,
        seconds: number,
        width: number,
        drawGoods: DrawGoods,
    ) {
        const trips = [...catches.map(fromArm), ...handMade.map(fromHand)];
        const known = new Set<number>();
        for (const trip of trips) {
            known.add(trip.key);
            const age = now - trip.at;
            if (age < 0) continue;
            let rider = this.riders.get(trip.key);
            if (rider) this.move(rider, lines, seconds);
            else this.riders.set(trip.key, (rider = this.start(trip, age, lines)));

            const emerge = trip.from ? emergeLift(age) : 0;
            const work = this.work(rider, lines, seconds);
            const lift = work === null ? null : work + emerge;
            const line = lines[rider.line - 1];
            const x = DROP_X + Math.round(rider.way);
            const hop = this.calm || trip.from ? 0 : (HOP[Math.floor(age / HOP_MS)] ?? 0);
            if (lift !== null && line && x < width + 12) drawGoods(rider.goods, trip.eventId, x, line.y + hop - lift);
        }
        for (const key of this.riders.keys()) if (!known.has(key)) this.riders.delete(key);
        lines.forEach((line) => line.setPending((slot) => this.pendingAt(trips, lines, line.position, slot)));
    }

    /** A box from before the tab was opened again is already on its way. */
    private start(trip: Trip, age: number, lines: readonly LineView[]): Rider {
        const speed = lines[trip.line - 1]?.speed ?? 0;
        const first = trip.from ? this.wayTo(trip.from.slot) : 0;
        const way = first + (age / 1000) * speed;
        const rider: Rider = { trip, goods: trip.goods, line: trip.line, way, step: 0, workedFor: 0, behind: 0, hasPassedNotifier: false };
        for (let step = trip.steps[0]; step && rider.way > this.wayTo(step.slot); step = trip.steps[rider.step]) {
            if (staysInside(step.did)) {
                rider.workedFor = Infinity;
                break;
            }
            this.finish(rider, step);
        }
        rider.hasPassedNotifier = rider.way > this.wayToNotifier(lines, rider);
        const line = lines[trip.line - 1];
        if (trip.from && line && age < 500) {
            const report = trip.from.did === 'pack' ? this.events.onPress : this.events.onCombine;
            report(DROP_X + Math.round(first), line.y);
        }
        return rider;
    }

    private finish(rider: Rider, step: Step) {
        rider.goods = step.goods;
        rider.line = step.line;
        rider.step += 1;
        rider.workedFor = 0;
    }

    private wayToNotifier(lines: readonly LineView[], { line }: Rider): number {
        return this.wayTo(lines[line - 1]?.notifierSlot ?? Infinity);
    }

    private move(rider: Rider, lines: readonly LineView[], seconds: number) {
        const line = lines[rider.line - 1];
        if (!line?.isMoving) return;
        const slide = rider.workedFor > 0 ? 0 : Math.min(rider.behind, seconds * line.speed * SLIDE);
        rider.behind -= slide;
        rider.way += seconds * line.speed + slide;
        if (!rider.hasPassedNotifier && rider.way >= this.wayToNotifier(lines, rider)) {
            rider.hasPassedNotifier = true;
            line.notify();
        }
    }

    /** Lets the machine under the box do its part. Returns how high the box is, or null when it is not seen. */
    private work(rider: Rider, lines: readonly LineView[], seconds: number): number | null {
        const step = rider.trip.steps[rider.step];
        if (!step || rider.way < this.wayTo(step.slot)) return 0;
        const machine = this.machineOf(lines, step);
        if (!machine) {
            // It has just been moved away. What the factory has counted stays as it is.
            if (staysInside(step.did)) return null;
            this.finish(rider, step);
            return 0;
        }
        const before = rider.workedFor;
        const passed = lines[rider.line - 1]?.isMoving ? seconds * 1000 : 0;
        rider.workedFor += passed;
        const work = workAt(step.did, rider.workedFor);
        this.report(step, machine, before, rider.workedFor, lines[rider.line - 1]!.y, lines[step.line - 1]?.y ?? 0);
        if (work.isChanged) {
            if (rider.line !== step.line) rider.hasPassedNotifier = false;
            rider.goods = step.goods;
            rider.line = step.line;
        }
        rider.behind += rider.way - this.wayTo(step.slot);
        rider.way = this.wayTo(step.slot);
        if (work.isDone) this.finish(rider, step);
        return work.lift;
    }

    private report({ did, goods }: Step, machine: Machine, before: number, after: number, from: number, to: number) {
        const old = workAt(did, before);
        const now = workAt(did, after);
        // A box that has been inside for long does not keep the machine busy.
        if (before === Infinity || (old.lift === null && now.lift === null && staysInside(did))) return;
        machine.idleFor = 0;
        if (did === 'pack') {
            machine.isPacking = true;
            machine.pressed = pressDepth(after);
        }
        const x = machine.x + Math.floor(MACHINE.width / 2);
        if (before === 0 && after > 0) {
            if (did === 'scan') this.events.onScan(x, from);
            else this.events.onPull(x, from);
        }
        if (did === 'pack' && isPressed(after) && !isPressed(before)) this.events.onPress(x, to);
        if (now.isChanged && !old.isChanged) this.events.onGain(goods, x, to);
        if (did === 'combine' && now.isChanged && !old.isChanged) this.events.onCombine(x, to);
    }

    /** The combiner belongs to its upper line. */
    private machineOf(lines: readonly LineView[], { did, line, slot }: Step): Machine | null {
        const view = lines[line - 1];
        const model = view?.slotAt(slot);
        if (!view || model?.kind !== KIND_OF[did]) return null;
        return model.kind === 'combiner' && model.isLower ? (lines[line - 2]?.machine(slot) ?? null) : view.machine(slot);
    }

    /** What is counted in a machine but has not come to it yet, oldest first. */
    private pendingAt(trips: readonly Trip[], lines: readonly LineView[], line: number, slot: number): Pending[] {
        const isCombiner = lines[line - 1]?.slotAt(slot)?.kind === 'combiner';
        return trips.flatMap((trip) => {
            const rider = this.riders.get(trip.key);
            const from = rider ? rider.step + (rider.workedFor > 0 ? 1 : 0) : 0;
            return trip.steps.flatMap((step, index) => {
                const isHere = step.slot === slot && (step.line === line || (isCombiner && step.line === line + 1));
                if (index < from || !isHere) return [];
                const goods = trip.steps[index - 1]?.goods ?? trip.goods;
                return { did: step.did, goods };
            });
        });
    }
}
