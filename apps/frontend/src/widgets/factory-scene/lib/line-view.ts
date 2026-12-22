import type { Catch } from '@my-app/engine';
import { Container, Sprite, TilingSprite, type Texture } from 'pixi.js';
import { LINE_ARROW_GAP, LINE_BELT_HEIGHT, LINE_SPEED } from '@/entities/belt-event';
import { drawSign, drawText, YELLOW } from '@/shared/lib/pixi/pixel-art';
import type { Part } from '@/shared/lib/pixi/highlight';
import type { TextureCache } from '@/shared/lib/pixi/texture';
import { armTarget, stepArm, SWING_MS } from './arm-motion';
import { ARM_BASE, DROP_X, LINE_BELT, lineY, MACHINE, machineX, SIGN } from './layout';
import { ARM_OFFSET, heldBox, MACHINE_RISE } from './machines';

type MachineModel = { kind: 'packer'; waiting: string } | { kind: 'notifier'; /** It has somebody to write to. */ isOn: boolean };

/** What the scene shows on one line. The texts are ready to draw. */
export interface LineModel {
    position: number;
    label: string;
    /** Why the line stands still, or null when it works. */
    stoppedLabel: string | null;
    cooldownMs: number;
    /** Machine places from left to right. */
    slots: (MachineModel | null)[];
}

export interface LineTextures {
    belt: Texture;
    base: Texture;
    arm: readonly Texture[];
    slot: Texture;
    slotActive: Texture;
    packer: Texture;
    packerStopped: Texture;
    notifier: Texture;
    notifierOff: Texture;
}

interface Rider {
    caught: Catch;
    /** How far the box has moved since the arm put it down. */
    way: number;
}

export type DrawBox = (caught: Catch, x: number, y: number, isPack: boolean) => void;

/** One line: the arm, the moving belt, the boxes on it and the machines. */
export class LineView {
    /** Under the boxes. */
    readonly back = new Container();
    /** Above the boxes. */
    readonly front = new Container();
    private readonly belt: TilingSprite;
    private readonly arm = new Sprite();
    private readonly sign = new Sprite();
    private readonly stopSign = new Sprite();
    private readonly machines: { body: Sprite; count: Sprite; x: number }[];
    private readonly riders = new Map<number, Rider>();
    private readonly base: Sprite;
    private activeSlot: number | null = null;
    private position = 0.5;
    private drawnAt: number | null = null;
    private readonly y: number;

    constructor(
        private model: LineModel,
        private readonly textures: LineTextures,
        private readonly texts: TextureCache,
        private readonly labelFont: string,
    ) {
        this.y = lineY(model.position);
        this.belt = new TilingSprite({ texture: textures.belt, width: 1, height: LINE_BELT_HEIGHT });
        this.belt.position.set(LINE_BELT.left, this.y + LINE_BELT.top + 4);
        this.back.addChild(this.belt);

        const base = (this.base = new Sprite(textures.base));
        base.position.set(ARM_BASE.left, this.y + ARM_BASE.top);
        this.sign.position.set(SIGN.left, this.y + SIGN.top);
        this.machines = model.slots.map((_, index) => {
            const x = machineX(index + 1);
            const body = new Sprite();
            const count = new Sprite();
            count.position.set(x + 4, this.y + MACHINE.top + 39);
            this.front.addChild(body, count);
            return { body, count, x };
        });
        this.front.addChild(base, this.sign, this.stopSign, this.arm);
        this.setModel(model);
    }

    setModel(model: LineModel) {
        this.model = model;
        const sign = (text: string, color?: string) =>
            this.texts.get(`${color} ${text}`, () => drawSign(text, this.labelFont, { color }));
        this.sign.texture = sign(`${model.position} ${model.label}`);
        this.stopSign.visible = model.stoppedLabel !== null;
        if (model.stoppedLabel !== null) this.stopSign.texture = sign(model.stoppedLabel, '#814730');
        this.stopSign.position.set(SIGN.left + this.sign.texture.width + 3, this.y + SIGN.top);

        model.slots.forEach((slot, index) => {
            const { body, count, x } = this.machines[index]!;
            const empty = index + 1 === this.activeSlot ? this.textures.slotActive : this.textures.slot;
            body.texture = slot ? this.machineTexture(slot) : empty;
            body.position.set(x, this.y + MACHINE.top - (slot ? MACHINE_RISE : 0));
            count.visible = slot?.kind === 'packer';
            if (slot?.kind === 'packer') count.texture = this.texts.get(`count ${slot.waiting}`, () => drawText(slot.waiting, this.labelFont, YELLOW));
        });
    }

    /** The notifier also works while the line stands still. */
    private machineTexture(machine: MachineModel): Texture {
        const { packer, packerStopped, notifier, notifierOff } = this.textures;
        if (machine.kind === 'notifier') return machine.isOn ? notifier : notifierOff;
        return this.model.stoppedLabel === null ? packer : packerStopped;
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
            const body = this.machines[slot - 1]?.body;
            return this.model.slots[slot - 1] && body ? { key: `machine ${this.model.slots[slot - 1]!.kind}`, parts: [body] } : null;
        }
        const key = `arm ${this.textures.arm.indexOf(this.arm.texture)} ${this.model.position} ${this.model.label}`;
        return { key, parts: [this.base, this.arm, this.sign] };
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
        this.arm.texture = this.textures.arm[Math.round(this.position * (this.textures.arm.length - 1))]!;
        this.arm.position.set(ARM_OFFSET.x, this.y + ARM_OFFSET.y);
        if (target.holds) {
            const { x, y } = heldBox(this.position);
            drawBox(target.holds, x, this.y + y, false);
        }

        if (isMoving) this.belt.tilePosition.x = (this.belt.tilePosition.x + seconds * LINE_SPEED) % LINE_ARROW_GAP;
        this.drawRiders(catches, now, isMoving ? seconds * LINE_SPEED : 0, width, drawBox);
    }

    private drawRiders(catches: readonly Catch[], now: number, step: number, width: number, drawBox: DrawBox) {
        const packerSlot = this.model.slots.findIndex((slot) => slot?.kind === 'packer') + 1;
        const packerWay = packerSlot > 0 ? machineX(packerSlot) + Math.floor(MACHINE.width / 2) - DROP_X : 0;
        const known = new Set<number>();
        for (const caught of catches) {
            known.add(caught.slotAt);
            const age = now - caught.at - SWING_MS;
            if (age < 0) continue;
            let rider = this.riders.get(caught.slotAt);
            // A box from before the tab was opened again is already on its way.
            if (!rider) this.riders.set(caught.slotAt, (rider = { caught, way: (age / 1000) * LINE_SPEED }));
            else rider.way += step;

            const isPacked = rider.way >= packerWay;
            if (caught.to === 'buffer' && isPacked) continue;
            const x = DROP_X + Math.round(rider.way);
            if (x < width + 12) drawBox(caught, x, this.y, caught.to === 'pack' && isPacked);
        }
        for (const slotAt of this.riders.keys()) if (!known.has(slotAt)) this.riders.delete(slotAt);
    }

    destroy() {
        this.back.destroy({ children: true });
        this.front.destroy({ children: true });
    }
}

