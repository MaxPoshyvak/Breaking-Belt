import type { Catch } from '@my-app/engine';
import type { GoodsType, PackBuffer, ProductType } from '@my-app/types';
import { Container, Sprite, TilingSprite, type Texture } from 'pixi.js';
import { LINE_ARROW_GAP, LINE_BELT_HEIGHT } from '@/entities/belt-event';
import { ANTENNA, BEAM, COMBINER_ART, COMBINER_UP_ART, HOPPER, MACHINE_RISE, PRESS, SCAN_SCALE } from '@/entities/factory';
import { drawSign, drawCounter, drawText, SIGN_HEIGHT, YELLOW } from '@/shared/lib/pixi/pixel-art';
import type { Part } from '@/shared/lib/pixi/highlight';
import { type TextureCache, toTexture } from '@/shared/lib/pixi/texture';
import { ARM_OFFSET, CLAW, clawAt, drawArmBase, drawArmPoses, heldBox, paintOf } from './arm';
import { armTarget, stepArm, SWING_MS } from './arm-motion';
import { drawLineSign, type SignPictures } from './line-sign';
import { ARM_BASE, DROP_X, LINE_BELT, lineY, MACHINE, SIGN, type FactoryLayout } from './layout';
import { SCAN_MS, seenInPacker, seenInTrays, type Pending, type Tray } from './work-motion';

export type MachineModel =
    | { kind: 'packer'; /** Goods of each kind that wait for a full pack. */ waiting: PackBuffer; size: number }
    | { kind: 'notifier'; /** It has somebody to write to. */ isOn: boolean }
    | { kind: 'scanner'; /** It works again this long after the last box. */ restMs: number; readyAt: number }
    | {
          kind: 'combiner';
          /** It stands on two lines, and both of them have this model. The upper one draws it. */
          isLower: boolean;
          /** `waiting`: one of the parts will never come, so the player has to do something. */
          state: 'working' | 'waiting' | 'stopped';
          /** The part from the upper line goes first. */
          trays: readonly [Tray, Tray];
          product: ProductType;
          isOutputUp: boolean;
      };

/** What the scene shows on one line. The texts are ready to draw. */
export interface LineModel {
    position: number;
    /** What the arm takes, in words. */
    label: string;
    /** Stand on the sign instead of the words. */
    pictures: SignPictures | null;
    /** A note under the sign: why the arm takes nothing. Null when it works. */
    stopLabel: string | null;
    /** A short why, for the player who points at the note. The window of the line says more. */
    stopReason: string | null;
    /** The belt itself stands still, because the goods have nowhere to go. */
    isStopped: boolean;
    armLevel: number;
    cooldownMs: number;
    /** Art pixels a second. */
    speed: number;
    /** Machine places from left to right. */
    slots: (MachineModel | null)[];
}

/** Nothing was drawn for longer than this: the tab was hidden. */
const PAUSE_S = 2;

type CombinerTextures = Record<Extract<MachineModel, { kind: 'combiner' }>['state'] | 'busy', Texture>;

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
    scanner: Texture;
    /** One picture for each step of the scale. */
    scannerRests: readonly Texture[];
    beam: Texture;
    combiner: CombinerTextures;
    combinerUp: CombinerTextures;
    gears: readonly Texture[];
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
    onNotify: (x: number, y: number) => void;
}

export interface Machine {
    x: number;
    /** Everything below, together. */
    group: Container;
    press: Sprite;
    body: Sprite;
    hopper: Sprite;
    waves: Sprite;
    count: Sprite;
    beam: Sprite;
    gear: Sprite;
    /** The recipe on the combiner: a picture and a number for each part, and the product. */
    parts: { icon: Sprite; count: Sprite }[];
    product: Sprite;
    /** How far the press has come down in this frame. */
    pressed: number;
    isPacking: boolean;
    /** Milliseconds since it was busy the last time. */
    idleFor: number;
}

export type DrawHeld = (caught: Catch, x: number, y: number) => void;

/** An event older than this happened while nobody was looking: no sound and no sparks. */
const FRESH_MS = 250;
const WRITE_MS = 1_100;
const BUSY_MS = 200;
const GEAR_MS = 90;

/** One line: the arm, the moving belt and the machines. The boxes on it are drawn by `Riders`. */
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
    private armTextures: ArmTextures;
    private activeSlot: number | null = null;
    private armPosition = 0.5;
    private drawnAt: number | null = null;
    private grabbedAt = 0;
    private held: Catch | null = null;
    private pendingAt: (slot: number) => readonly Pending[] = () => [];
    /** Center of the belt. */
    readonly y: number;

    constructor(
        private model: LineModel,
        private readonly textures: LineTextures,
        private readonly arms: ArmTextureCache,
        private readonly texts: TextureCache,
        private readonly labelFont: string,
        private readonly iconOf: (type: GoodsType) => Texture,
        private readonly events: LineEvents,
        private readonly calm: boolean,
        private readonly layout: FactoryLayout,
    ) {
        this.y = lineY(model.position);
        this.armTextures = arms.get(model.armLevel);
        this.belt = new TilingSprite({ texture: textures.belt, width: 1, height: LINE_BELT_HEIGHT });
        this.belt.position.set(LINE_BELT.left, this.y + LINE_BELT.top + 4);
        this.back.addChild(this.belt);

        this.base.position.set(ARM_BASE.left, this.y + ARM_BASE.top);
        this.sign.position.set(SIGN.left, this.y + SIGN.top);
        // Their borders share one row of pixels.
        this.stopSign.position.set(SIGN.left, this.y + SIGN.top + SIGN_HEIGHT - 1);
        this.machines = model.slots.map((_, index) => {
            const x = layout.machineX(index + 1);
            const machine: Machine = {
                x,
                group: new Container(),
                press: new Sprite(textures.press),
                body: new Sprite(),
                hopper: new Sprite(textures.hopper),
                waves: new Sprite(),
                count: new Sprite(),
                beam: new Sprite(textures.beam),
                gear: new Sprite(textures.gears[0]),
                parts: [0, 1].map(() => ({ icon: new Sprite(), count: new Sprite() })),
                product: new Sprite(),
                pressed: 0,
                isPacking: false,
                idleFor: Infinity,
            };
            machine.beam.position.set(x + BEAM.x, this.y + MACHINE.top + BEAM.y);
            machine.count.position.set(x + 4, this.y + MACHINE.top + 38);
            machine.press.x = x + PRESS.x;
            machine.waves.position.set(x + ANTENNA.x - 17, this.y + MACHINE.top - MACHINE_RISE - 18);
            const recipe = [machine.gear, machine.product, ...machine.parts.flatMap(({ icon, count }) => [icon, count])];
            machine.group.addChild(machine.press, machine.beam, machine.body, machine.hopper, machine.waves, machine.count, ...recipe);
            this.front.addChild(machine.group);
            return machine;
        });
        this.front.addChild(this.base, this.sign, this.stopSign, this.arm, this.claw);
        this.setModel(model);
    }

    setModel(model: LineModel) {
        this.model = model;
        this.armTextures = this.arms.get(model.armLevel);
        this.base.texture = this.armTextures.base;
        const { signWidth, longSignWidth } = this.layout;
        const [first] = model.slots;
        const isTallNear = first?.kind === 'combiner' && !first.isLower;
        const lineSignWidth = isTallNear ? signWidth : longSignWidth;
        const signKey = JSON.stringify([model.position, model.label, model.pictures, lineSignWidth]);
        this.sign.texture = this.texts.get(signKey, () =>
            drawLineSign(model.position, model.label, model.pictures, this.labelFont, lineSignWidth),
        );
        this.stopSign.visible = model.stopLabel !== null;
        if (model.stopLabel !== null) {
            const text = model.stopLabel;
            const color = model.isStopped ? '#814730' : '#4a422c';
            this.stopSign.texture = this.texts.get(`${color} ${text}`, () => drawSign(text, this.labelFont, { color, maxWidth: signWidth }));
        }

        model.slots.forEach((slot, index) => {
            const machine = this.machines[index]!;
            const { body, count, hopper, press, waves, beam, gear, parts, product, x } = machine;
            const isPacker = slot?.kind === 'packer';
            const isCombiner = slot?.kind === 'combiner' && !slot.isLower;
            if (!slot) body.texture = index + 1 === this.activeSlot ? this.textures.slotActive : this.textures.slot;
            // The lower half of a combiner is drawn by the line above.
            body.visible = slot?.kind !== 'combiner' || isCombiner;
            body.position.set(x, this.y + MACHINE.top - (slot ? MACHINE_RISE : 0));
            count.visible = hopper.visible = press.visible = isPacker;
            for (const sprite of [gear, product, ...parts.flatMap((part) => [part.icon, part.count])]) sprite.visible = isCombiner;
            waves.visible = beam.visible = false;
            if (isCombiner) this.drawRecipe(machine, slot);
        });
        this.drawMachines(0);
    }

    private drawRecipe({ x, parts, product, gear }: Machine, model: Extract<MachineModel, { kind: 'combiner' }>) {
        const art = model.isOutputUp ? COMBINER_UP_ART : COMBINER_ART;
        gear.position.set(x + art.gear.x, this.y + MACHINE.top + art.gear.y);
        const put = (sprite: Sprite, type: GoodsType, centerX: number, centerY: number) => {
            sprite.texture = this.iconOf(type);
            const { width, height } = sprite.texture;
            sprite.position.set(x + centerX - Math.floor(width / 2), this.y + MACHINE.top + centerY - Math.floor(height / 2));
        };
        model.trays.forEach(({ type }, index) => {
            const row = art.rows[index]!;
            put(parts[index]!.icon, type, art.icon, row);
            parts[index]!.count.position.set(x + art.count, this.y + MACHINE.top + row - 5);
        });
        put(product, model.product, art.product.x, art.product.y);
    }

    /** The belt runs, also when the arm waits. */
    get isMoving(): boolean {
        return !this.model.isStopped;
    }
    get speed(): number {
        return this.model.speed;
    }
    get position(): number {
        return this.model.position;
    }
    get notifierSlot(): number | null {
        const index = this.model.slots.findIndex((slot) => slot?.kind === 'notifier');
        return index < 0 ? null : index + 1;
    }
    slotAt = (slot: number): MachineModel | null => this.model.slots[slot - 1] ?? null;
    machine = (slot: number): Machine | null => this.machines[slot - 1] ?? null;
    /** Boxes that are counted in a machine but have not come to it yet. */
    setPending(pendingAt: (slot: number) => readonly Pending[]) {
        this.pendingAt = pendingAt;
    }
    /** A box has passed the notifier. */
    notify() {
        const { notifierSlot } = this;
        const model = notifierSlot && this.slotAt(notifierSlot);
        const machine = notifierSlot && this.machine(notifierSlot);
        if (!machine || !model || model.kind !== 'notifier') return;
        machine.idleFor = 0;
        if (model.isOn) this.events.onNotify(machine.x + ANTENNA.x, this.y);
    }

    /** The machine in this place is in the hands of the player: only its trace stays. */
    setLiftedSlot(slot: number | null) {
        this.machines.forEach(({ group }, index) => {
            group.alpha = index + 1 === slot ? 0.3 : 1;
        });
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
            if (!machine.body.visible) return null;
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

    /** `last` and `next`: what the arm took and will take. */
    draw(last: Catch | null, next: Catch | null, now: number, drawHeld: DrawHeld) {
        const seconds = this.drawnAt === null ? 0 : Math.max(0, now - this.drawnAt) / 1000;
        const isBack = this.drawnAt === null || seconds > PAUSE_S;
        this.drawnAt = now;
        const { isMoving } = this;

        const target = armTarget(last, next, now, this.model.cooldownMs, this.model.stopLabel !== null);
        // A stopped arm freezes, but it still puts down the box it holds.
        if (isMoving || target.holds) this.armPosition = stepArm(this.armPosition, target, seconds);
        this.drawArm(target.holds, now, drawHeld);

        if (isMoving) this.belt.tilePosition.x = (this.belt.tilePosition.x + seconds * this.model.speed) % LINE_ARROW_GAP;
        this.drawMachines(seconds * 1000);
        if (isBack) this.resumeScanners(now);
    }

    /** The page has just been opened, or its tab was hidden: a busy scanner goes on from the right place of its scale. */
    private resumeScanners(now: number) {
        this.model.slots.forEach((slot, index) => {
            if (slot?.kind !== 'scanner' || slot.readyAt <= now) return;
            this.machines[index]!.idleFor = Math.max(0, slot.restMs - SCAN_MS - (slot.readyAt - now));
        });
    }

    private drawArm(holds: Catch | null, now: number, drawHeld: DrawHeld) {
        const { poses } = this.armTextures;
        this.arm.texture = poses[Math.round(this.armPosition * (poses.length - 1))]!;
        this.arm.position.set(ARM_OFFSET.x, this.y + ARM_OFFSET.y);
        this.claw.texture = holds ? this.textures.claw : this.textures.clawOpen;
        const claw = clawAt(this.armPosition);
        this.claw.position.set(claw.x - CLAW.x, this.y + claw.y - CLAW.y);
        const { x, y } = heldBox(this.armPosition);
        if (holds) {
            drawHeld(holds, x, this.y + y);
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
        this.model.slots.forEach((slot, index) => {
            const machine = this.machines[index]!;
            machine.idleFor += passedMs;
            if (slot?.kind === 'packer') this.drawPacker(machine, slot, index + 1);
            else if (slot?.kind === 'notifier') this.drawNotifier(machine, slot.isOn);
            else if (slot?.kind === 'scanner') {
                machine.body.texture = this.scannerTexture(machine.idleFor, slot.restMs);
                machine.beam.visible = machine.idleFor < BUSY_MS;
            } else if (slot?.kind === 'combiner' && !slot.isLower) this.drawCombiner(machine, slot, index + 1);
            machine.pressed = 0;
            machine.isPacking = false;
        });
    }

    private scannerTexture(idleFor: number, restMs: number): Texture {
        const { scanner, scannerRests } = this.textures;
        // The factory counts the rest from the moment when the box comes under the light, not when it leaves.
        const rested = (idleFor + SCAN_MS) / restMs;
        return rested >= 1 ? scanner : scannerRests[Math.floor(rested * (SCAN_SCALE + 1))]!;
    }

    private numbers(text: string): Texture {
        return this.texts.get(`count ${text}`, () => drawText(text, this.labelFont, YELLOW));
    }

    private drawPacker(machine: Machine, { waiting, size }: Extract<MachineModel, { kind: 'packer' }>, slot: number) {
        const { packer, packerStopped, packerWorks } = this.textures;
        const { isStopped } = this.model;
        const isBusy = machine.idleFor < BUSY_MS;
        machine.body.texture = isStopped ? packerStopped : isBusy ? packerWorks : packer;
        // It shakes while it works.
        const shake = isBusy && !isStopped && !this.calm ? Math.floor((this.drawnAt ?? 0) / 70) % 2 : 0;
        machine.hopper.position.set(machine.x + HOPPER.x, this.y + MACHINE.top + HOPPER.y + shake);
        machine.press.y = this.y + MACHINE.top + PRESS.y + Math.round(machine.pressed);
        // The number goes together with the boxes that the player sees.
        const seen = machine.isPacking ? size : seenInPacker(waiting, this.pendingAt(slot), size);
        const text = `${seen}/${size}`;
        machine.count.texture = this.texts.get(`packed ${text}`, () => drawCounter(text, this.labelFont));
    }

    private drawNotifier(machine: Machine, isOn: boolean) {
        const { notifier, notifierOff, notifierWrites, waves } = this.textures;
        // It also works while the line stands still.
        const isWriting = isOn && machine.idleFor < WRITE_MS;
        machine.body.texture = !isOn ? notifierOff : isWriting ? notifierWrites : notifier;
        machine.waves.visible = isWriting;
        const frame = this.calm ? waves.length - 1 : Math.floor(machine.idleFor / 180) % waves.length;
        machine.waves.texture = waves[frame]!;
    }

    private drawCombiner(machine: Machine, model: Extract<MachineModel, { kind: 'combiner' }>, slot: number) {
        const { gears } = this.textures;
        const combiner = model.isOutputUp ? this.textures.combinerUp : this.textures.combiner;
        const isBusy = machine.idleFor < BUSY_MS;
        machine.body.texture = combiner[isBusy && model.state === 'working' ? 'busy' : model.state];
        if (isBusy && !this.calm) machine.gear.texture = gears[Math.floor((this.drawnAt ?? 0) / GEAR_MS) % gears.length]!;
        const seen = seenInTrays(model.trays, this.pendingAt(slot));
        // A tray holds more than one product needs, but here only the part that is missing matters.
        model.trays.forEach(({ need }, index) => {
            machine.parts[index]!.count.texture = this.numbers(`${Math.min(seen[index]!, need)}/${need}`);
        });
    }

    destroy() {
        this.back.destroy({ children: true });
        this.front.destroy({ children: true });
    }
}
