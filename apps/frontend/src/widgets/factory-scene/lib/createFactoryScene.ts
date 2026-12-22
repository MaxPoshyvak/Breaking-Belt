import { EVENT_TYPES, type EventType } from '@my-app/types';
import { Application, Container, Graphics, Sprite, Texture, TextureSource, TilingSprite } from 'pixi.js';
import type { BeltTimeline, TimelineBox } from '@/entities/belt-event';
import { drawRows } from '@/shared/lib/pixi/pixel-art';
import { SpritePool } from '@/shared/lib/pixi/sprite-pool';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import { BELT, BURN_Y, FURNACE, MOUTH, SLOT_GAP, slotY } from './layout';
import { BOX_ART } from './sprites';
import { drawBackground, drawBeltTile, drawFlames, drawRareGlow, drawSign, FLAME } from './textures';

export type TypeLabels = Record<EventType, string>;

interface Options {
    host: HTMLElement;
    timeline: BeltTimeline;
    viewport: Viewport;
    labels: TypeLabels;
    labelFont: string;
    calm: boolean;
}

export interface FactoryScene {
    resize: (viewport: Viewport) => void;
    setLabels: (labels: TypeLabels) => void;
    /** Mouse position in the scene, in CSS pixels. Null when the mouse has left. */
    setPointer: (point: { x: number; y: number } | null) => void;
    boxAt: (point: { x: number; y: number }) => TimelineBox | null;
    /** Moves the keyboard mark along the belt. Returns the marked box. */
    pick: (step: 1 | -1) => TimelineBox | null;
    picked: () => TimelineBox | null;
    clearPick: () => void;
    destroy: () => void;
}

const FLAME_FRAMES = 6;
const FLAME_MS = 110;
const CALM_FLAME_MS = 900;
const SPARKS = 8;

interface Spark {
    x: number;
    y: number;
    dx: number;
    dy: number;
    life: number;
}

const toTexture = (canvas: HTMLCanvasElement): Texture => {
    const texture = Texture.from(canvas, true);
    texture.source.scaleMode = 'nearest';
    return texture;
};

/** Draws the belt and the furnace. It knows nothing about the rules of the game. */
export const createFactoryScene = async (options: Options): Promise<FactoryScene> => {
    const { host, timeline, labelFont, calm } = options;
    let { viewport, labels } = options;

    TextureSource.defaultOptions.scaleMode = 'nearest';
    const app = new Application();
    await app.init({
        width: viewport.width,
        height: viewport.height,
        resolution: 1,
        antialias: false,
        roundPixels: true,
        backgroundColor: '#574c3a',
        preference: 'webgl',
    });
    app.canvas.setAttribute('aria-hidden', 'true');
    app.canvas.style.imageRendering = 'pixelated';
    host.append(app.canvas);

    const boxTextures = Object.fromEntries(
        EVENT_TYPES.map((type) => [type, toTexture(drawRows(BOX_ART[type].rows, BOX_ART[type].palette))]),
    ) as Record<EventType, Texture>;
    const flames = drawFlames(FLAME_FRAMES).map(toTexture);
    const glow = toTexture(drawRareGlow());
    const beltTile = toTexture(drawBeltTile());
    const signs = new Map<EventType, Texture>();

    const background = new Sprite();
    const belt = new TilingSprite({ texture: beltTile, width: BELT.width, height: 1 });
    belt.position.set(BELT.left, BELT.top);
    const boxes = new Container();
    const pool = new SpritePool(boxes);
    const fire = new Sprite(flames[0]);
    fire.position.set(MOUTH.left + 3, FURNACE.bottom - 1 - FLAME.height);
    const sparkLayer = new Container();
    const sparkPool = new SpritePool(sparkLayer);
    const mark = new Graphics();
    const sign = new Sprite();
    app.stage.addChild(background, belt, boxes, fire, sparkLayer, mark, sign);

    let pointer: { x: number; y: number } | null = null;
    let pickedSlot: number | null = null;
    let burntUntil = 0;
    const sparks: Spark[] = [];

    const resize = (next: Viewport) => {
        viewport = next;
        app.renderer.resize(next.width, next.height);
        app.canvas.style.width = `${next.width * next.unit}px`;
        app.canvas.style.height = `${next.height * next.unit}px`;
        const old = background.texture;
        background.texture = toTexture(drawBackground(next.width, next.height));
        if (old !== Texture.EMPTY) old.destroy(true);
        belt.height = next.height - BELT.top;
    };

    const clearSigns = () => {
        sign.texture = Texture.EMPTY;
        for (const texture of signs.values()) texture.destroy(true);
        signs.clear();
    };

    const signFor = (type: EventType): Texture => {
        let texture = signs.get(type);
        if (!texture) signs.set(type, (texture = toTexture(drawSign(labels[type], labelFont))));
        return texture;
    };

    const visible = (now: number): { box: TimelineBox; y: number }[] =>
        timeline
            .list()
            .map((box) => ({ box, y: slotY(box.slotAt, now, viewport.height) }))
            .filter(({ y }) => y > BURN_Y && y < viewport.height + 12);

    const visibleNow = () => {
        const now = timeline.now(Date.now());
        return now === null ? [] : visible(now);
    };

    const boxAt = ({ x, y }: { x: number; y: number }): TimelineBox | null => {
        const left = x / viewport.unit;
        const top = y / viewport.unit;
        if (Math.abs(left - BELT.center) > 12) return null;
        return visibleNow().find((item) => Math.abs(item.y - top) <= 11)?.box ?? null;
    };

    const picked = () => visibleNow().find(({ box }) => box.slotAt === pickedSlot)?.box ?? null;

    const burn = (now: number) => {
        for (const { slotAt } of timeline.list()) {
            if (slotAt <= burntUntil || slotY(slotAt, now, viewport.height) > BURN_Y) continue;
            // After a pause many boxes are long gone. Only one that burns right now makes sparks.
            const isFresh = slotY(slotAt, now, viewport.height) > BURN_Y - 10;
            burntUntil = slotAt;
            if (calm || !isFresh) continue;
            for (let i = 0; i < SPARKS; i++) {
                sparks.push({
                    x: BELT.center - 8 + Math.random() * 16,
                    y: FURNACE.bottom - 12,
                    dx: (Math.random() - 0.5) * 16,
                    dy: -18 - Math.random() * 30,
                    life: 0.5 + Math.random() * 0.6,
                });
            }
        }
    };

    const drawSparks = (seconds: number) => {
        sparkPool.begin();
        for (let i = sparks.length - 1; i >= 0; i--) {
            const spark = sparks[i]!;
            spark.x += spark.dx * seconds;
            spark.y += spark.dy * seconds;
            spark.life -= seconds;
            if (spark.life <= 0) {
                sparks.splice(i, 1);
                continue;
            }
            const sprite = sparkPool.next(Texture.WHITE);
            sprite.setSize(1, 1);
            sprite.position.set(Math.round(spark.x), Math.round(spark.y));
            sprite.tint = spark.life > 0.35 ? 0xffd272 : 0xf2912c;
        }
        sparkPool.end();
    };

    const drawBoxes = (now: number) => {
        const items = visible(now);
        const hovered = pointer && boxAt(pointer);
        let marked: { box: TimelineBox; y: number } | undefined;
        pool.begin();
        for (const item of items) {
            const { box, y } = item;
            const texture = boxTextures[box.type];
            const left = BELT.center - Math.floor(texture.width / 2);
            const top = y - Math.floor(texture.height / 2);
            if (box.type === 'ai_release') {
                const light = pool.next(glow);
                light.position.set(BELT.center - 14, y - 14);
                light.tint = 0xffffff;
                light.alpha = 1;
            }
            const shadow = pool.next(texture);
            shadow.position.set(left + 2, top + 2);
            shadow.tint = 0x000000;
            shadow.alpha = 0.3;
            const sprite = pool.next(texture);
            sprite.position.set(left, top);
            sprite.tint = 0xffffff;
            sprite.alpha = 1;
            if (box === hovered || (!hovered && box.slotAt === pickedSlot)) marked = item;
        }
        pool.end();

        mark.visible = sign.visible = marked !== undefined;
        if (!marked) return;
        const { width, height } = boxTextures[marked.box.type];
        const left = BELT.center - Math.floor(width / 2) - 1;
        const top = marked.y - Math.floor(height / 2) - 1;
        mark.clear()
            .rect(left, top, width + 2, 1)
            .rect(left, top + height + 1, width + 2, 1)
            .rect(left, top, 1, height + 2)
            .rect(left + width + 1, top, 1, height + 2)
            .fill('#ffcc57');
        sign.texture = signFor(marked.box.type);
        sign.position.set(BELT.left + BELT.width + 16, Math.min(marked.y - 7, viewport.height - 16));
    };

    app.ticker.add(({ deltaMS }) => {
        const clock = Date.now();
        fire.texture = flames[Math.floor(clock / (calm ? CALM_FLAME_MS : FLAME_MS)) % FLAME_FRAMES]!;
        const now = timeline.now(clock);
        if (now === null) return;
        // The belt itself moves together with the boxes on it.
        belt.tilePosition.y = (slotY(0, now, viewport.height) - BELT.top) % SLOT_GAP;
        burn(now);
        drawBoxes(now);
        drawSparks(Math.min(deltaMS, 100) / 1000);
    });

    resize(viewport);

    return {
        resize,
        setLabels: (next) => {
            labels = next;
            clearSigns();
        },
        setPointer: (point) => {
            pointer = point;
        },
        boxAt,
        pick: (step) => {
            const items = visibleNow();
            if (items.length === 0) return null;
            const current = items.findIndex(({ box }) => box.slotAt === pickedSlot);
            const next = items[current < 0 ? 0 : (current + step + items.length) % items.length]!.box;
            pickedSlot = next.slotAt;
            return next;
        },
        picked,
        clearPick: () => {
            pickedSlot = null;
        },
        destroy: () => {
            clearSigns();
            for (const texture of [...Object.values(boxTextures), ...flames, glow, beltTile, background.texture]) {
                texture.destroy(true);
            }
            app.destroy({ removeView: true }, { children: true });
        },
    };
};
