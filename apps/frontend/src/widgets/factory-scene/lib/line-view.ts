import type { Catch } from '@my-app/engine';
import { Container, Sprite, TilingSprite, type Texture } from 'pixi.js';
import { LINE_ARROW_GAP, LINE_BELT_HEIGHT, LINE_SPEED } from '@/entities/belt-event';
import { drawSign, drawText, YELLOW } from '@/shared/lib/pixi/pixel-art';
import type { Part } from '@/shared/lib/pixi/highlight';
import { type TextureCache, toTexture } from '@/shared/lib/pixi/texture';
import { ARM_OFFSET, CLAW, clawAt, drawArmBase, drawArmPoses, heldBox, paintOf } from './arm';
import { armTarget, stepArm, SWING_MS } from './arm-motion';
import { ARM_BASE, DROP_X, LINE_BELT, lineY, MACHINE, machineX, SIGN } from './layout';
import { ANTENNA, HOPPER, MACHINE_RISE, PRESS } from './machines';
import { boxInPacker, PACK_MS, pressDepth, seenInPacker } from './packer-motion';

type MachineModel =
    | { kind: 'packer'; /** Boxes of each type that wait for a full pack. */ waiting: Partial<Record<Catch['type'], number>>; size: number }
    | { kind: 'notifier'; /** It has somebody to write to. */ isOn: boolean };

/** What the scene shows on one line. The texts are ready to draw. */
export interface LineModel {
    position: number;
    label: string;
    /** Why the line stands still, or null when it works. */
    stoppedLabel: string | null;
    armLevel: number;
    cooldownMs: number;
    /** Machine places from left to right. */
    slots: (MachineModel | null)[];
}

export interface LineTextures {
    belt: Texture;
    claw: Texture;
    clawOpen: Texture;
    slot: Texture;
    slotActive: Texture;
    packer: Texture;
    packerWorks: Texture;
    packerStopped: Texture;
    hopper: Texture;
    press: Texture;
    notifier: Texture;
    notifierWrites: Texture;
    notifierOff: Texture;
    waves: readonly Texture[];
}

export interface ArmTextures {
    base: Texture;
    poses: readonly Texture[];
}

/** Arms are drawn only for the levels that are on the screen. */
export class ArmTextureCache {
    private readonly levels = new Map<number, ArmTextures>();

    get(level: number): ArmTextures {
        const paint = paintOf(level);
        let textures = this.levels.get(paint);
        if (!textures) {
            textures = { base: toTexture(drawArmBase(level)), poses: drawArmPoses(level).map(toTexture) };
            this.levels.set(paint, textures);
        }
        return textures;
    }

    clear() {
        for (const { base, poses } of this.levels.values()) for (const texture of [base, ...poses]) texture.destroy(true);
        this.levels.clear();
    }
}

/** Things that happen on a line. The scene adds sound and particles to them. */
export interface LineEvents {
    onGrab: (caught: Catch, x: number, y: number) => void;
    onDrop: (caught: Catch, x: number, y: number) => void;
    /** The packer took a box in. */
    onPacker: (caught: Catch, x: number, y: number) => void;
    /** The press has come down on a finished pack. */
    onPress: (x: number, y: number) => void;
    onNotify: (x: number, y: number) => void;
}

interface Rider {
    caught: Catch;
    /** How far the box has moved since the arm put it down. */
    way: number;
    /** How long the packer has been working on it, in milliseconds. */
    packedFor: number;
    /** How far it is behind because it stood under the press. */
    behind: number;
    hasPassedNotifier: boolean;
}

interface Machine {
    x: number;
    press: Sprite;
    body: Sprite;
    hopper: Sprite;
    waves: Sprite;
    count: Sprite;
    /** Milliseconds since it was busy the last time. */
    idleFor: number;
}

export type DrawBox = (caught: Catch, x: number, y: number, isPack: boolean) => void;

/** An event older than this happened while nobody was looking: no sound and no sparks. */
const FRESH_MS = 250;
const WRITE_MS = 1_100;
const BUSY_MS = 200;
/** A box that was put down jumps a little. */
const HOP = [-2, -1, 0, -1];
const HOP_MS = 60;

/** One line: the arm, the moving belt, the boxes on it and the machines. */
export class LineView {
    /** Under the boxes. */
    readonly back = new Container();
    /** Above the boxes. */
    readonly front = new Container();
    private readonly belt: TilingSprite;
    private readonly base = new Sprite();
    private readonly arm = new Sprite();
    private readonly claw = new Sprite();
    private readonly sign = new Sprite();
    private readonly stopSign = new Sprite();
    private readonly machines: Machine[];
    private readonly riders = new Map<number, Rider>();
    private armTextures: ArmTextures;
    private activeSlot: number | null = null;
    private position = 0.5;
    private drawnAt: number | null = null;
    private grabbedAt = 0;
    private held: Catch | null = null;
    private readonly y: number;

    constructor(
        private model: LineModel,
        private readonly textures: LineTextures,
        private readonly arms: ArmTextureCache,
        private readonly texts: TextureCache,
        private readonly labelFont: string,
        private readonly events: LineEvents,
        private readonly calm: boolean,
    ) {
        this.y = lineY(model.position);
        this.armTextures = arms.get(model.armLevel);
        this.belt = new TilingSprite({ texture: textures.belt, width: 1, height: LINE_BELT_HEIGHT });
        this.belt.position.set(LINE_BELT.left, this.y + LINE_BELT.top + 4);
        this.back.addChild(this.belt);

        this.base.position.set(ARM_BASE.left, this.y + ARM_BASE.top);
        this.sign.position.set(SIGN.left, this.y + SIGN.top);
        this.machines = model.slots.map((_, index) => {
            const x = machineX(index + 1);
            const machine: Machine = {
                x,
                press: new Sprite(textures.press),
                body: new Sprite(),
                hopper: new Sprite(textures.hopper),
                waves: new Sprite(),
                count: new Sprite(),
                idleFor: Infinity,
            };
            machine.count.position.set(x + 4, this.y + MACHINE.top + 39);
            machine.press.x = x + PRESS.x;
            machine.waves.position.set(x + ANTENNA.x - 17, this.y + MACHINE.top - MACHINE_RISE - 18);
            this.front.addChild(machine.press, machine.body, machine.hopper, machine.waves, machine.count);
            return machine;
        });
        this.front.addChild(this.base, this.sign, this.stopSign, this.arm, this.claw);
        this.setModel(model);
    }

    setModel(model: LineModel) {
        this.model = model;
        this.armTextures = this.arms.get(model.armLevel);
        this.base.texture = this.armTextures.base;
        const sign = (text: string, color?: string) =>
            this.texts.get(`${color} ${text}`, () => drawSign(text, this.labelFont, { color }));
        this.sign.texture = sign(`${model.position} ${model.label}`);
        this.stopSign.visible = model.stoppedLabel !== null;
        if (model.stoppedLabel !== null) this.stopSign.texture = sign(model.stoppedLabel, '#814730');
        this.stopSign.position.set(SIGN.left + this.sign.texture.width + 3, this.y + SIGN.top);

        model.slots.forEach((slot, index) => {
            const { body, count, hopper, press, waves, x } = this.machines[index]!;
            const isPacker = slot?.kind === 'packer';
            const empty = index + 1 === this.activeSlot ? this.textures.slotActive : this.textures.slot;
            if (!slot) body.texture = empty;
            body.position.set(x, this.y + MACHINE.top - (slot ? MACHINE_RISE : 0));
            count.visible = hopper.visible = press.visible = isPacker;
            if (!slot || isPacker) waves.visible = false;
        });
        this.drawMachines(0);
    }

    /** Lights up an empty place, or stops it. */
    setActiveSlot(slot: number | null) {
        if (slot === this.activeSlot) return;
        this.activeSlot = slot;
        this.setModel(this.model);
    }

    /** What the highlight goes around: a machine, or the arm with its sign. */
    parts(slot: number | null): { key: string; parts: Part[] } | null {
        if (slot !== null) {
            const machine = this.machines[slot - 1];
            const model = this.model.slots[slot - 1];
            if (!model || !machine) return null;
            const parts = model.kind === 'packer' ? [machine.body, machine.hopper] : [machine.body];
            return { key: `machine ${model.kind} ${machine.hopper.y - machine.body.y}`, parts };
        }
        const pose = this.armTextures.poses.indexOf(this.arm.texture);
        const key = `arm ${this.model.armLevel} ${pose} ${this.held !== null} ${this.model.position} ${this.model.label}`;
        return { key, parts: [this.base, this.arm, this.claw, this.sign] };
    }

    resize(width: number) {
        this.belt.width = width - LINE_BELT.left;
    }

    /** `catches` are the boxes of this line only, oldest first. */
    draw(catches: readonly Catch[], next: Catch | null, now: number, width: number, drawBox: DrawBox) {
        const seconds = this.drawnAt === null ? 0 : Math.max(0, now - this.drawnAt) / 1000;
        this.drawnAt = now;
        const isMoving = this.model.stoppedLabel === null;
        const last = catches.at(-1) ?? null;

        const target = armTarget(last, next, now, this.model.cooldownMs);
        // A stopped arm freezes, but it still puts down the box it holds.
        if (isMoving || target.holds) this.position = stepArm(this.position, target, seconds);
        this.drawArm(target.holds, now, drawBox);

        if (isMoving) this.belt.tilePosition.x = (this.belt.tilePosition.x + seconds * LINE_SPEED) % LINE_ARROW_GAP;
        this.drawRiders(catches, now, isMoving ? seconds : 0, width, drawBox);
        this.drawCount(catches);
        this.drawMachines(seconds * 1000);
    }

    private drawArm(holds: Catch | null, now: number, drawBox: DrawBox) {
        const { poses } = this.armTextures;
        this.arm.texture = poses[Math.round(this.position * (poses.length - 1))]!;
        this.arm.position.set(ARM_OFFSET.x, this.y + ARM_OFFSET.y);
        this.claw.texture = holds ? this.textures.claw : this.textures.clawOpen;
        const claw = clawAt(this.position);
        this.claw.position.set(claw.x - CLAW.x, this.y + claw.y - CLAW.y);
        const { x, y } = heldBox(this.position);
        if (holds) {
            drawBox(holds, x, this.y + y, false);
            if (holds.at > this.grabbedAt) {
                this.grabbedAt = holds.at;
                if (now - holds.at < FRESH_MS) this.events.onGrab(holds, x, this.y + y);
            }
        } else if (this.held && now - this.held.at - SWING_MS < FRESH_MS) {
            this.events.onDrop(this.held, DROP_X, this.y);
        }
        this.held = holds;
    }

    private drawMachines(passedMs: number) {
        const { packer, packerStopped, packerWorks, notifier, notifierOff, notifierWrites, waves } = this.textures;
        const isStopped = this.model.stoppedLabel !== null;
        this.model.slots.forEach((slot, index) => {
            const machine = this.machines[index]!;
            machine.idleFor += passedMs;
            if (slot?.kind === 'packer') {
                const isBusy = machine.idleFor < BUSY_MS;
                machine.body.texture = isStopped ? packerStopped : isBusy ? packerWorks : packer;
                // It shakes while it works.
                const shake = isBusy && !isStopped && !this.calm ? Math.floor((this.drawnAt ?? 0) / 70) % 2 : 0;
                machine.hopper.position.set(machine.x + HOPPER.x, this.y + MACHINE.top + HOPPER.y + shake);
                const pressed = Math.max(0, ...[...this.riders.values()].map((rider) => this.pressOn(rider)));
                machine.press.y = this.y + MACHINE.top + PRESS.y + Math.round(pressed);
            } else if (slot) {
                // The notifier also works while the line stands still.
                const isWriting = slot.isOn && machine.idleFor < WRITE_MS;
                machine.body.texture = !slot.isOn ? notifierOff : isWriting ? notifierWrites : notifier;
                machine.waves.visible = isWriting;
                const frame = this.calm ? waves.length - 1 : Math.floor(machine.idleFor / 180) % waves.length;
                machine.waves.texture = waves[frame]!;
            }
        });
    }

    /** The number on the packer goes together with the boxes that the player sees. */
    private drawCount(catches: readonly Catch[]) {
        const index = this.model.slots.findIndex((slot) => slot?.kind === 'packer');
        const slot = this.model.slots[index];
        if (slot?.kind !== 'packer') return;
        const isPacking = catches.some(({ slotAt, to }) => {
            const packedFor = this.riders.get(slotAt)?.packedFor ?? 0;
            return to === 'pack' && packedFor > 0 && packedFor < PACK_MS;
        });
        const onTheWay = catches.filter(
            ({ slotAt, to }) => (to === 'pack' || to === 'buffer') && !this.riders.get(slotAt)?.packedFor,
        );
        const text = `${isPacking ? slot.size : seenInPacker(slot.waiting, onTheWay, slot.size)}/${slot.size}`;
        this.machines[index]!.count.texture = this.texts.get(`count ${text}`, () => drawText(text, this.labelFont, YELLOW));
    }

    private pressOn({ caught, packedFor }: Rider): number {
        return caught.to === 'pack' ? pressDepth(packedFor) : 0;
    }

    /** Way from the arm to the middle of a machine of this kind, or null when the line does not have it. */
    private wayTo(kind: MachineModel['kind']): { way: number; machine: Machine } | null {
        const machine = this.machines[this.model.slots.findIndex((slot) => slot?.kind === kind)];
        return machine ? { way: machine.x + Math.floor(MACHINE.width / 2) - DROP_X, machine } : null;
    }

    private drawRiders(catches: readonly Catch[], now: number, seconds: number, width: number, drawBox: DrawBox) {
        const packer = this.wayTo('packer');
        const notifier = this.wayTo('notifier');
        const known = new Set<number>();
        for (const caught of catches) {
            known.add(caught.slotAt);
            const age = now - caught.at - SWING_MS;
            if (age < 0) continue;
            let rider = this.riders.get(caught.slotAt);
            if (rider) {
                // A pack slides forward a little until it is back in its place in the row.
                const slide = rider.packedFor < PACK_MS ? 0 : Math.min(rider.behind, seconds * LINE_SPEED * 0.6);
                rider.behind -= slide;
                rider.way += seconds * LINE_SPEED + slide;
            } else {
                // A box from before the tab was opened again is already on its way.
                const way = (age / 1000) * LINE_SPEED;
                rider = {
                    caught,
                    way,
                    behind: 0,
                    packedFor: packer && way > packer.way ? PACK_MS : 0,
                    hasPassedNotifier: Boolean(notifier && way > notifier.way),
                };
                this.riders.set(caught.slotAt, rider);
            }
            if (notifier && !rider.hasPassedNotifier && rider.way >= notifier.way) {
                rider.hasPassedNotifier = true;
                notifier.machine.idleFor = 0;
                const slot = this.model.slots[this.machines.indexOf(notifier.machine)];
                if (slot?.kind === 'notifier' && slot.isOn) this.events.onNotify(notifier.machine.x + ANTENNA.x, this.y);
            }

            let lift = 0;
            let isPack = false;
            // Without a packer the boxes have to be on the belt: it may have just been moved away.
            const isForPacker = caught.to === 'buffer' || caught.to === 'pack';
            if (isForPacker && packer && rider.way >= packer.way) {
                const step = this.packBox(rider, packer.machine, seconds);
                // It stands under the press until the pack is ready, or stays inside for good.
                if (!step || rider.packedFor < PACK_MS) {
                    rider.behind += rider.way - packer.way;
                    rider.way = packer.way;
                }
                if (!step) continue;
                ({ lift, isPack } = step);
            }
            const x = DROP_X + Math.round(rider.way);
            const hop = this.calm ? 0 : (HOP[Math.floor(age / HOP_MS)] ?? 0);
            if (x < width + 12) drawBox(caught, x, this.y + hop - lift, isPack);
        }
        for (const slotAt of this.riders.keys()) if (!known.has(slotAt)) this.riders.delete(slotAt);
    }

    /** Null when the box is inside the packer. */
    private packBox(rider: Rider, machine: Machine, seconds: number): { lift: number; isPack: boolean } | null {
        const before = rider.packedFor;
        const isPack = rider.caught.to === 'pack';
        if (before < PACK_MS) {
            if (before === 0 && seconds > 0) this.events.onPacker(rider.caught, machine.x + 29, this.y);
            rider.packedFor += seconds * 1000;
            machine.idleFor = 0;
        }
        const step = boxInPacker(rider.packedFor, isPack);
        if (step?.isPressed && !boxInPacker(before, isPack)?.isPressed) this.events.onPress(machine.x + 29, this.y);
        return step;
    }

    destroy() {
        this.back.destroy({ children: true });
        this.front.destroy({ children: true });
    }
}
