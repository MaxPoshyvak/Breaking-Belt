import type { Catch } from '@my-app/engine';
import { EVENT_TYPES, type EventType } from '@my-app/types';
import { Container, Sprite, Texture, TilingSprite } from 'pixi.js';
import { BOX_ART, drawLineBeltTile, PACK_ART, type BeltTimeline, type TimelineBox } from '@/entities/belt-event';
import { createPixiApp, resizePixiApp } from '@/shared/lib/pixi/createPixiApp';
import { drawRows, drawSign } from '@/shared/lib/pixi/pixel-art';
import { Highlight } from '@/shared/lib/pixi/highlight';
import { SpritePool } from '@/shared/lib/pixi/sprite-pool';
import { TextureCache, toTexture } from '@/shared/lib/pixi/texture';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import { BELT, BURN_Y, CAT, FURNACE, MOUTH, newLineY, SIGN, SLOT_GAP, slotY, worldHeight } from './layout';
import { LineView, type LineModel } from './line-view';
import { drawArmBase, drawArmPoses, drawEmptySlot, drawNotifier, drawPacker, LAMP } from './machines';
import { drawButterfly, drawCat } from './scenery';
import { drawBackground, drawBeltTile, drawFlames, drawRareGlow, FLAME } from './textures';

/** Everything the scene shows besides the moving boxes. The texts are ready to draw. */
export interface SceneModel {
    lines: LineModel[];
    /** The sign under the last line, or null when there are no more lines to buy. */
    newLineLabel: string | null;
    typeLabels: Record<EventType, string>;
}

/** What the arms took and will take. The scene reads it in every frame. */
export interface CatchSource {
    readonly catches: ReadonlyMap<number, Catch>;
    readonly upcoming: readonly Catch[];
}

interface Options {
    host: HTMLElement;
    timeline: BeltTimeline;
    source: CatchSource;
    viewport: Viewport;
    model: SceneModel;
    labelFont: string;
    calm: boolean;
}

/** A thing that can be pressed. */
export type SceneTarget =
    | { kind: 'line'; position: number }
    | { kind: 'slot'; position: number; slot: number }
    | { kind: 'newLine' };

interface Point {
    x: number;
    y: number;
}

export interface SceneBox {
    eventId: number;
}

export interface FactoryScene {
    resize: (viewport: Viewport) => void;
    setModel: (model: SceneModel) => void;
    /** Shows which thing is under the mouse or in focus. */
    setActive: (target: SceneTarget | null) => void;
    /** Scrolled distance in art pixels. */
    setScroll: (top: number) => void;
    /** Mouse position in the window, in CSS pixels. Null when the mouse has left. */
    setPointer: (point: Point | null) => void;
    boxAt: (point: Point) => SceneBox | null;
    /** Moves the keyboard mark along the belt. Returns the marked box. */
    pick: (step: 1 | -1) => TimelineBox | null;
    picked: () => TimelineBox | null;
    clearPick: () => void;
    /** A covered scene does not draw. */
    setPaused: (isPaused: boolean) => void;
    destroy: () => void;
}

const FLAME_FRAMES = 6;
const FLAME_MS = 110;
const CALM_FLAME_MS = 900;
const SPARKS = 8;
const CAT_BREATH_MS = 1400;
/** Where the butterflies fly and how fast, as shares of the window. */
const BUTTERFLIES = [
    { x: 0.62, y: 0.2, speed: 1 },
    { x: 0.36, y: 0.24, speed: 0.7 },
];

interface Spark {
    x: number;
    y: number;
    dx: number;
    dy: number;
    life: number;
}

/** A box that was drawn in the last frame, for the mouse and the keyboard. */
interface Drawn {
    eventId: number;
    type: EventType;
    x: number;
    y: number;
    texture: Texture;
    box: TimelineBox | null;
}

/** Draws the belt, the lines and the furnace. It knows nothing about the rules of the game. */
export const createFactoryScene = async (options: Options): Promise<FactoryScene> => {
    const { host, timeline, source, labelFont, calm } = options;
    let { viewport, model } = options;
    const app = await createPixiApp(host, viewport);

    const boxTextures = Object.fromEntries(
        EVENT_TYPES.map((type) => [type, toTexture(drawRows(BOX_ART[type].rows, BOX_ART[type].palette))]),
    ) as Record<EventType, Texture>;
    const pack = toTexture(drawRows(PACK_ART.rows, PACK_ART.palette));
    const flames = drawFlames(FLAME_FRAMES).map(toTexture);
    const glow = toTexture(drawRareGlow());
    const beltTile = toTexture(drawBeltTile());
    const lineTextures = {
        belt: toTexture(drawLineBeltTile()),
        base: toTexture(drawArmBase()),
        arm: drawArmPoses().map(toTexture),
        slot: toTexture(drawEmptySlot('#e0b04c')),
        slotActive: toTexture(drawEmptySlot('#fff0b8')),
        packer: toTexture(drawPacker(LAMP.working)),
        packerStopped: toTexture(drawPacker(LAMP.stopped)),
        notifier: toTexture(drawNotifier(LAMP.working)),
        notifierOff: toTexture(drawNotifier(LAMP.stopped)),
    };
    const texts = new TextureCache();

    const world = new Container();
    const background = new Sprite();
    const belt = new TilingSprite({ texture: beltTile, width: BELT.width, height: 1 });
    belt.position.set(BELT.left, BELT.top);
    const lineBacks = new Container();
    const boxes = new Container();
    const pool = new SpritePool(boxes);
    const lineFronts = new Container();
    const newLineSign = new Sprite();
    const fire = new Sprite(flames[0]);
    fire.position.set(MOUTH.left + 3, FURNACE.bottom - 1 - FLAME.height);
    const sparkLayer = new Container();
    const sparkPool = new SpritePool(sparkLayer);
    const sign = new Sprite();
    world.addChild(background, belt, lineBacks, boxes, fire, sparkLayer, lineFronts, newLineSign);
    const highlight = new Highlight(world);
    world.addChild(sign);
    const catFrames = drawCat().map(toTexture);
    const cat = new Sprite(catFrames[0]);
    cat.position.set(CAT.x, CAT.y);
    const butterflyFrames = drawButterfly().map(toTexture);
    const butterflies = calm ? [] : BUTTERFLIES.map(() => new Sprite());
    world.addChildAt(cat, 1);
    world.addChildAt(new Container({ children: butterflies }), world.children.length);
    app.stage.addChild(world);

    let lines: LineView[] = [];
    let backgroundKey = '';
    let scroll = 0;
    let pointer: Point | null = null;
    let active: SceneTarget | null = null;
    let pickedSlot: number | null = null;
    let burntUntil = 0;
    let drawn: Drawn[] = [];
    const sparks: Spark[] = [];

    /** Lays the ground again when the window or the number of lines has changed. */
    const layout = () => {
        const height = worldHeight(model.lines.length + (model.newLineLabel === null ? 0 : 1), viewport.height);
        const key = `${viewport.width} ${height} ${model.lines.length}`;
        if (key === backgroundKey) return;
        backgroundKey = key;
        const old = background.texture;
        const positions = model.lines.map(({ position }) => position);
        background.texture = toTexture(drawBackground(viewport.width, height, positions));
        if (old !== Texture.EMPTY) old.destroy(true);
        belt.height = height - BELT.top;
        for (const line of lines) line.resize(viewport.width);
    };

    const setModel = (next: SceneModel) => {
        model = next;
        while (lines.length > model.lines.length) lines.pop()!.destroy();
        model.lines.forEach((line, index) => {
            const view = lines[index];
            if (view) return view.setModel(line);
            const created = new LineView(line, lineTextures, texts, labelFont);
            created.resize(viewport.width);
            lines = [...lines, created];
            lineBacks.addChild(created.back);
            lineFronts.addChild(created.front);
        });
        const { newLineLabel } = model;
        newLineSign.visible = newLineLabel !== null;
        if (newLineLabel !== null) {
            newLineSign.texture = texts.get(`new ${newLineLabel}`, () =>
                drawSign(newLineLabel, labelFont, { color: '#4a422c' }),
            );
            newLineSign.position.set(SIGN.left, newLineY(model.lines.length));
        }
        layout();
    };

    const resize = (next: Viewport) => {
        viewport = next;
        resizePixiApp(app, next);
        layout();
    };

    const boxUnder = ({ x, y }: Point): Drawn | null => {
        const left = x / viewport.unit;
        const top = y / viewport.unit + scroll;
        // The last one is drawn on top.
        return drawn.findLast((one) => Math.abs(one.x - left) <= 12 && Math.abs(one.y - top) <= 11) ?? null;
    };

    const onBelt = () => drawn.flatMap(({ box }) => box ?? []).sort((a, b) => a.slotAt - b.slotAt);
    const picked = () => onBelt().find(({ slotAt }) => slotAt === pickedSlot) ?? null;

    const burn = (box: TimelineBox, y: number) => {
        if (box.slotAt <= burntUntil) return;
        burntUntil = box.slotAt;
        // After a pause many boxes are long gone. Only one that burns right now makes sparks.
        if (calm || y < BURN_Y - 10) return;
        for (let i = 0; i < SPARKS; i++) {
            sparks.push({
                x: BELT.center - 8 + Math.random() * 16,
                y: FURNACE.bottom - 12,
                dx: (Math.random() - 0.5) * 16,
                dy: -18 - Math.random() * 30,
                life: 0.5 + Math.random() * 0.6,
            });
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

    const drawBox = (type: EventType, texture: Texture, x: number, y: number) => {
        const left = x - Math.floor(texture.width / 2);
        const top = y - Math.floor(texture.height / 2);
        if (type === 'ai_release') {
            const light = pool.next(glow);
            light.position.set(x - 14, y - 14);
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
    };

    const drawBeltBoxes = (now: number) => {
        for (const box of timeline.list()) {
            const caught = source.catches.get(box.slotAt);
            if (caught && now >= caught.at) continue;
            const y = slotY(box.slotAt, now);
            if (y <= BURN_Y) burn(box, y);
            if (y <= BURN_Y || y > belt.height + BELT.top + 12) continue;
            const texture = boxTextures[box.type];
            drawBox(box.type, texture, BELT.center, y);
            drawn.push({ eventId: box.eventId, type: box.type, x: BELT.center, y, texture, box });
        }
    };

    const drawLines = (now: number) => {
        const catches = [...source.catches.values()].filter(({ at }) => at <= now).sort((a, b) => a.at - b.at);
        lines.forEach((line, index) => {
            const position = index + 1;
            line.draw(
                catches.filter((one) => one.line === position),
                source.upcoming.find((one) => one.line === position && one.at > now) ?? null,
                now,
                viewport.width,
                ({ eventId, type }, x, y, isPack) => {
                    const texture = isPack ? pack : boxTextures[type];
                    drawBox(type, texture, x, y);
                    drawn.push({ eventId, type, x, y, texture, box: null });
                },
            );
        });
    };

    const showActive = (target: SceneTarget) => {
        if (target.kind === 'newLine') {
            return highlight.show(`new ${model.newLineLabel}`, [newLineSign]);
        }
        const found = lines[target.position - 1]?.parts(target.kind === 'slot' ? target.slot : null);
        if (found) highlight.show(found.key, found.parts);
    };

    /** The outline of the thing under the mouse or the keyboard mark, and the name of a box. */
    const drawMark = () => {
        highlight.hide();
        const marked = pointer ? boxUnder(pointer) : drawn.find(({ box }) => box && box.slotAt === pickedSlot);
        sign.visible = Boolean(marked);
        if (!marked) {
            if (active) showActive(active);
            return;
        }
        const { texture, x, y } = marked;
        const left = x - Math.floor(texture.width / 2);
        highlight.show(`box ${texture.uid}`, [{ texture, x: left, y: y - Math.floor(texture.height / 2) }]);
        const label = model.typeLabels[marked.type];
        sign.texture = texts.get(`type ${label}`, () => drawSign(label, labelFont));
        sign.position.set(x + 14, Math.min(y - 7, scroll + viewport.height - 16));
    };

    const drawAnimals = (clock: number) => {
        cat.texture = catFrames[Math.floor(clock / (calm ? CAT_BREATH_MS * 2 : CAT_BREATH_MS)) % catFrames.length]!;
        butterflies.forEach((sprite, index) => {
            const { x, y, speed } = BUTTERFLIES[index]!;
            const time = (clock / 1000) * speed + index * 40;
            sprite.texture = butterflyFrames[Math.floor(clock / 140) % butterflyFrames.length]!;
            sprite.position.set(
                Math.round(viewport.width * x + Math.sin(time * 0.23) * 90 + Math.sin(time * 0.9) * 12),
                Math.round(viewport.height * y + Math.sin(time * 0.37) * 18 + Math.sin(time * 1.7) * 6),
            );
        });
    };

    app.ticker.add(({ deltaMS }) => {
        const clock = Date.now();
        fire.texture = flames[Math.floor(clock / (calm ? CALM_FLAME_MS : FLAME_MS)) % FLAME_FRAMES]!;
        drawAnimals(clock);
        const now = timeline.now(clock);
        if (now === null) return;
        // The belt itself moves together with the boxes on it.
        belt.tilePosition.y = (slotY(0, now) - BELT.top) % SLOT_GAP;
        drawn = [];
        pool.begin();
        drawBeltBoxes(now);
        drawLines(now);
        pool.end();
        drawMark();
        drawSparks(Math.min(deltaMS, 100) / 1000);
    });

    setModel(model);
    resize(viewport);

    return {
        resize,
        setModel,
        setActive: (target) => {
            active = target;
            for (const line of lines) line.setActiveSlot(null);
            if (target?.kind === 'slot') lines[target.position - 1]?.setActiveSlot(target.slot);
        },
        setScroll: (top) => {
            scroll = Math.round(top);
            world.y = -scroll;
        },
        setPointer: (point) => {
            pointer = point;
        },
        boxAt: boxUnder,
        pick: (step) => {
            const items = onBelt();
            if (items.length === 0) return null;
            const current = items.findIndex(({ slotAt }) => slotAt === pickedSlot);
            const next = items[current < 0 ? 0 : (current + step + items.length) % items.length]!;
            pickedSlot = next.slotAt;
            pointer = null;
            return next;
        },
        picked,
        clearPick: () => {
            pickedSlot = null;
        },
        setPaused: (isPaused) => {
            if (isPaused) app.ticker.stop();
            else app.ticker.start();
        },
        destroy: () => {
            texts.clear();
            highlight.clear();
            const { arm, ...single } = lineTextures;
            const textures = [...Object.values(boxTextures), ...flames, ...arm, ...Object.values(single), ...catFrames, ...butterflyFrames];
            for (const texture of [...textures, pack, glow, beltTile, background.texture]) texture.destroy(true);
            app.destroy({ removeView: true }, { children: true });
        },
    };
};
