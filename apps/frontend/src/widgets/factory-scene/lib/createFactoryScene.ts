import { isRare, type Catch, type Goods } from '@my-app/engine';
import type { GoodsType, MachinePlace } from '@my-app/types';
import { Container, Sprite, Texture, TilingSprite } from 'pixi.js';
import type { HandMade } from '@/entities/factory';
import { drawLineBeltTile, goodsKey, GoodsTextures, type BeltTimeline, type TimelineBox } from '@/entities/belt-event';
import { createPixiApp, resizePixiApp } from '@/shared/lib/pixi/createPixiApp';
import { drawSign } from '@/shared/lib/pixi/pixel-art';
import { drawGain, drawPriceTag, type PriceTag } from '@/shared/lib/pixi/price-tag';
import { Highlight } from '@/shared/lib/pixi/highlight';
import { SpritePool } from '@/shared/lib/pixi/sprite-pool';
import { createParticleTextures, Particles } from '@/shared/lib/pixi/particles';
import { TextureCache, toTexture } from '@/shared/lib/pixi/texture';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import type { Season } from '@/shared/lib/season';
import { Garlands } from '@/shared/lib/season/Garlands';
import { Snowfall } from '@/shared/lib/season/Snowfall';
import { playSound } from '@/shared/lib/sound';
import { drawClaw } from './arm';
import { Carried, type Move } from './carried';
import { HAT_RISE, withHat } from './cat-hat';
import { drawFireLight, drawFlames, FIRE_LIGHT, FLAME } from './furnace';
import { BELT, BURN_Y, CHIMNEY, factoryLayout, FURNACE, LINE_GAP, lineY, MACHINE, MOUTH, newLineY, SIGN, SLOT_GAP, slotY, STRIP, worldHeight } from './layout';
import { ArmTextureCache, LineView, type LineEvents, type LineModel } from './line-view';
import {
    drawBeam,
    drawCombiner,
    drawEmptySlot,
    drawGears,
    drawHopper,
    drawNotifier,
    drawPacker,
    drawPress,
    drawScanner,
    drawTargetSlot,
    drawWaves,
    LAMP,
    SCAN_SCALE,
} from '@/entities/factory';
import { Meadow } from './meadow';
import { Riders, type WorkEvents } from './riders';
import { drawButterfly, drawCat, drawCloudShade } from './scenery';
import { drawBackground, drawBeltTile, drawRareGlow, takenAreas } from './textures';

/** Everything the scene shows besides the moving boxes. The texts are ready to draw. */
export interface SceneModel {
    lines: LineModel[];
    /** The sign under the last line, or null when there are no more lines to buy. */
    newLineLabel: string | null;
    /** Names and prices of goods, by `goodsKey`. */
    goodsTags: Record<string, PriceTag>;
}

/** What the arms took and will take. The scene reads it in every frame. */
export interface CatchSource {
    readonly catches: ReadonlyMap<number, Catch>;
    readonly upcoming: readonly Catch[];
    readonly handMade: readonly HandMade[];
}

interface Options {
    host: HTMLElement;
    timeline: BeltTimeline;
    source: CatchSource;
    viewport: Viewport;
    model: SceneModel;
    labelFont: string;
    calm: boolean;
    /** Changes only the look of the yard. */
    season: Season | null;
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
    /** Takes a machine from its place, or puts it back with null. It follows the mouse until then. */
    setMove: (move: Move | null) => void;
    /** The place where the carried machine would stand now. */
    setMoveOver: (place: MachinePlace | null) => void;
    /** Scrolled distance in art pixels. */
    setScroll: (top: number) => void;
    /** Mouse position in the window, in CSS pixels. Null when the mouse has left. */
    setPointer: (point: Point | null) => void;
    /** A finger is less exact than the mouse: with `isTouch` the nearest box counts. */
    boxAt: (point: Point, isTouch: boolean) => SceneBox | null;
    /** The sign with the price stays over this box while its card is open. For a finger, which can not point at it. */
    setTouched: (eventId: number | null) => void;
    /** Moves the keyboard mark along the belt. Returns the marked box. */
    pick: (step: 1 | -1) => TimelineBox | null;
    picked: () => TimelineBox | null;
    clearPick: () => void;
    /** A covered scene does not draw. */
    setPaused: (isPaused: boolean) => void;
    destroy: () => void;
}

/** A box this close to the finger is meant, in art pixels. */
const FINGER = 22;
const FLAME_FRAMES = 16;
const FLAME_MS = 85;
const CALM_FLAME_MS = 900;
/** The fire stays high this long after it got a box. */
const FLARE_MS = 700;
const SMOKE_EVERY_MS = 420;
/** Between two small stars around a rare box. */
const TWINKLE_EVERY_MS = 260;
const TWITCH = { every: 7_300, long: 160 };
const CLOUDS = [
    { start: 0.1, top: 40, speed: 5 },
    { start: 0.75, top: 190, speed: 4 },
];
const CAT_BREATH_MS = 1400;
/** The money that a machine has added is seen this long. */
const GAIN_SECONDS = 1.6;
/** Where the butterflies fly and how fast, as shares of the window. */
const BUTTERFLIES = [
    { x: 0.62, y: 0.2, speed: 1 },
    { x: 0.36, y: 0.24, speed: 0.7 },
];

/** A box that was drawn in the last frame, for the mouse and the keyboard. */
interface Drawn {
    eventId: number;
    goods: Goods;
    x: number;
    y: number;
    texture: Texture;
    box: TimelineBox | null;
}

/** Draws the belt, the lines and the furnace. It knows nothing about the rules of the game. */
export const createFactoryScene = async (options: Options): Promise<FactoryScene> => {
    const { host, timeline, source, labelFont, calm, season } = options;
    const isWinter = season === 'newYear';
    let { viewport, model } = options;
    const place = factoryLayout(viewport);
    /** The right edge of the screen in the yard. */
    const rightEdge = () => place.left + viewport.width;
    const app = await createPixiApp(host, viewport);

    const goodsTextures = new GoodsTextures();
    const flames = drawFlames(FLAME_FRAMES, 0.72).map(toTexture);
    const highFlames = drawFlames(FLAME_FRAMES, 1).map(toTexture);
    const fireLights = [0, 3].map((grow) => toTexture(drawFireLight(grow)));
    const particleTextures = createParticleTextures();
    const glow = toTexture(drawRareGlow());
    const targetSlot = toTexture(drawTargetSlot());
    const beltTile = toTexture(drawBeltTile());
    const combinerTextures = (isOutputUp: boolean) => ({
        working: toTexture(drawCombiner(LAMP.working, isOutputUp)),
        busy: toTexture(drawCombiner('#a8f0a0', isOutputUp)),
        waiting: toTexture(drawCombiner(LAMP.busy, isOutputUp)),
        stopped: toTexture(drawCombiner(LAMP.stopped, isOutputUp)),
    });
    const lineTextures = {
        belt: toTexture(drawLineBeltTile()),
        claw: toTexture(drawClaw(false)),
        clawOpen: toTexture(drawClaw(true)),
        slot: toTexture(drawEmptySlot('#e0b04c')),
        slotActive: toTexture(drawEmptySlot('#fff0b8')),
        packer: toTexture(drawPacker(LAMP.working)),
        packerWorks: toTexture(drawPacker(LAMP.busy)),
        packerStopped: toTexture(drawPacker(LAMP.stopped)),
        hopper: toTexture(drawHopper()),
        press: toTexture(drawPress()),
        notifier: toTexture(drawNotifier(LAMP.working)),
        notifierWrites: toTexture(drawNotifier(LAMP.working, true)),
        notifierOff: toTexture(drawNotifier(LAMP.stopped)),
        waves: drawWaves().map(toTexture),
        scanner: toTexture(drawScanner(true)),
        scannerRests: Array.from({ length: SCAN_SCALE + 1 }, (_, filled) => toTexture(drawScanner(false, filled))),
        beam: toTexture(drawBeam()),
        combiner: combinerTextures(false),
        combinerUp: combinerTextures(true),
        gears: drawGears().map(toTexture),
    };
    const arms = new ArmTextureCache();
    const texts = new TextureCache();

    const world = new Container();
    world.position.set(-place.left, place.top);
    const background = new Sprite();
    const belt = new TilingSprite({ texture: beltTile, width: BELT.width, height: 1 });
    belt.position.set(BELT.left, BELT.top);
    const lineBacks = new Container();
    const boxes = new Container();
    const pool = new SpritePool(boxes);
    const lineFronts = new Container();
    const newLineSign = new Sprite();
    const fire = new Sprite(flames[0]);
    fire.position.set(MOUTH.left + 2, FURNACE.bottom - 1 - FLAME.height);
    const fireLight = new Sprite(fireLights[0]);
    fireLight.position.set(FIRE_LIGHT.x, FIRE_LIGHT.y);
    const meadow = new Meadow(calm, season);
    const garlands = isWinter ? new Garlands(calm) : null;
    const snowfall = isWinter && !calm ? new Snowfall() : null;
    const sparkLayer = new Container();
    const sparks = new Particles(sparkLayer);
    const airLayer = new Container();
    const air = new Particles(airLayer);
    const cloudShade = toTexture(drawCloudShade());
    const clouds = CLOUDS.map(() => new Sprite({ texture: cloudShade, alpha: isWinter ? 0.05 : 0.1 }));
    const sign = new Sprite();
    world.addChild(background, meadow.container, belt, fireLight, lineBacks, boxes, fire, lineFronts, sparkLayer, ...clouds, airLayer, newLineSign);
    if (garlands) world.addChildAt(garlands.container, world.getChildIndex(fireLight));
    const highlight = new Highlight(world);
    world.addChild(sign);
    const catArt = drawCat();
    const dressCat = (art: HTMLCanvasElement) => toTexture(isWinter ? withHat(art) : art);
    const catFrames = catArt.sleep.map(dressCat);
    const catTwitch = dressCat(catArt.twitch);
    const cat = new Sprite(catFrames[0]);
    cat.position.set(place.cat.x, place.cat.y - (isWinter ? HAT_RISE : 0));
    const butterflyFrames = drawButterfly().map(toTexture);
    const butterflies = calm || isWinter ? [] : BUTTERFLIES.map(() => new Sprite());
    world.addChildAt(cat, 1);
    world.addChildAt(new Container({ children: butterflies }), world.children.length);
    app.stage.addChild(world);
    if (snowfall) app.stage.addChild(snowfall.container);

    let lines: LineView[] = [];
    let backgroundKey = '';
    let scroll = 0;
    let pointer: Point | null = null;
    let touched: number | null = null;
    let active: SceneTarget | null = null;
    let carried: Carried | null = null;
    let moveOver: MachinePlace | null = null;
    let pickedSlot: number | null = null;
    let burntUntil = 0;
    let drawn: Drawn[] = [];
    let smokeAt = 0;
    let twinkleAt = 0;
    let flareUntil = 0;

    /** Left and right in the picture is left and right in the ears. */
    const sound = (name: Parameters<typeof playSound>[0], x: number, y: number) => {
        // What is scrolled away is not heard.
        const top = y + place.top - scroll;
        if (top > -20 && top < viewport.height + 20) playSound(name, { pan: ((x - place.left) / viewport.width) * 2 - 1 });
    };
    const burst = (x: number, y: number, count: number, frames: readonly Texture[], tint: number, speed: number) => {
        if (calm) return;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const push = speed * (0.4 + Math.random() * 0.6);
            sparks.emit({
                frames, tint, x, y,
                dx: Math.cos(angle) * push,
                dy: Math.sin(angle) * push * 0.7,
                life: 0.35 + Math.random() * 0.5,
            });
        }
    };
    const plain = (type: GoodsType): Goods => ({ type, scanned: false, packed: false });
    const iconOf = (type: GoodsType) => goodsTextures.get(plain(type));
    const lineEvents: LineEvents = {
        onGrab: ({ type }, x, y) => {
            sound(isRare(type) ? 'rare' : 'grab', x, y);
            if (isRare(type)) burst(x, y, 14, particleTextures.twinkle, 0xffffff, 46);
        },
        onDrop: (_, x, y) => {
            sound('drop', x, y);
            burst(x, y + 8, 4, particleTextures.dust, 0xb8a58a, 14);
        },
        onNotify: (x, y) => sound('notify', x, y),
    };
    /** Steam goes out of the top of a machine. */
    const steam = (x: number, y: number) => {
        if (calm) return;
        for (let i = 0; i < 4; i++) {
            air.emit({
                frames: particleTextures.smoke, alpha: 0.75, delay: i * 0.09,
                x: x + i * 5, y, dx: 4 + i * 2, dy: -13, life: 0.9,
            });
        }
    };
    const workEvents: WorkEvents = {
        onPull: (x, y) => sound('pull', x, y),
        onPress: (x, y) => {
            sound('press', x, y);
            burst(x, y + 6, 8, particleTextures.dust, 0xd9cdb8, 34);
            steam(x - 8, y - 42);
        },
        onScan: (x, y) => sound('scan', x, y),
        onCombine: (x, y) => {
            sound('combine', x, y);
            burst(x, y + 4, 8, particleTextures.twinkle, 0xffffff, 34);
            steam(x - 20, y - LINE_GAP - 60);
        },
        onGain: (goods, x, y) => {
            const gain = model.goodsTags[goodsKey(goods)]?.steps.at(-1)?.value;
            if (!gain || calm) return;
            const frame = texts.get(`gain ${gain}`, () => drawGain(gain, labelFont));
            air.emit({ frames: [frame], x: x + MACHINE.width / 2 + frame.width / 2 + 3, y: y - 16, dy: -11, life: GAIN_SECONDS });
        },
    };
    const riders = new Riders(workEvents, calm, place.machineX);

    /** Lays the ground again when the window or the number of lines has changed. */
    const layout = () => {
        const height = worldHeight(model.lines.length + (model.newLineLabel === null ? 0 : 1), viewport.height, place);
        const key = `${rightEdge()} ${height} ${model.lines.length}`;
        if (key === backgroundKey) return;
        backgroundKey = key;
        const old = background.texture;
        const positions = model.lines.map(({ position }) => position);
        background.texture = toTexture(drawBackground(rightEdge(), height, positions, season));
        garlands?.hang([
            { x: FURNACE.left, y: FURNACE.top + 1, width: FURNACE.width },
            // Along the lines, behind the machines.
            ...positions.map((line) => ({ x: STRIP.left + 4, y: lineY(line) + STRIP.top + 3, width: rightEdge() - STRIP.left })),
        ]);
        meadow.plant(rightEdge(), height, takenAreas(rightEdge(), height, positions, place.cat));
        if (old !== Texture.EMPTY) old.destroy(true);
        belt.height = height - BELT.top;
        for (const line of lines) line.resize(rightEdge());
    };

    const setModel = (next: SceneModel) => {
        model = next;
        while (lines.length > model.lines.length) lines.pop()!.destroy();
        model.lines.forEach((line, index) => {
            const view = lines[index];
            if (view) return view.setModel(line);
            const created = new LineView(line, lineTextures, arms, texts, labelFont, iconOf, lineEvents, calm, place);
            created.resize(rightEdge());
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
        snowfall?.resize(0, next.width, next.height);
        layout();
    };

    /** From the window to the yard. */
    const toYard = ({ x, y }: Point): Point => ({ x: x / viewport.unit + place.left, y: y / viewport.unit + scroll - place.top });

    const boxUnder = (point: Point): Drawn | null => {
        const { x: left, y: top } = toYard(point);
        // The last one is drawn on top.
        return drawn.findLast((one) => Math.abs(one.x - left) <= 12 && Math.abs(one.y - top) <= 11) ?? null;
    };

    const boxNear = (point: Point): Drawn | null => {
        const { x, y } = toYard(point);
        const distance = (one: Drawn) => Math.hypot(one.x - x, one.y - y);
        return drawn.filter((one) => distance(one) <= FINGER).sort((a, b) => distance(a) - distance(b))[0] ?? null;
    };

    const onBelt = () => drawn.flatMap(({ box }) => box ?? []).sort((a, b) => a.slotAt - b.slotAt);
    const picked = () => onBelt().find(({ slotAt }) => slotAt === pickedSlot) ?? null;

    const burn = (box: TimelineBox, y: number) => {
        if (box.slotAt <= burntUntil) return;
        burntUntil = box.slotAt;
        // After a pause many boxes are long gone. Only one that burns right now makes sparks.
        if (y < BURN_Y - 10) return;
        flareUntil = Date.now() + FLARE_MS;
        sound('burn', BELT.center, FURNACE.bottom);
        if (calm) return;
        for (let i = 0; i < 9; i++) {
            sparks.emit({
                frames: particleTextures.spark,
                tint: i % 3 ? 0xffb347 : 0xffe08a,
                x: BELT.center - 11 + Math.random() * 22,
                y: FURNACE.bottom - 10 - Math.random() * 8,
                dx: (Math.random() - 0.5) * 22,
                dy: -22 - Math.random() * 34,
                gravity: -8,
                life: 0.5 + Math.random() * 0.7,
            });
        }
    };

    const drawFire = (clock: number) => {
        const isHigh = clock < flareUntil;
        const frame = Math.floor(clock / (calm ? CALM_FLAME_MS : FLAME_MS));
        fire.texture = (isHigh ? highFlames : flames)[frame % FLAME_FRAMES]!;
        fireLight.texture = fireLights[isHigh || (!calm && frame % 5 === 0) ? 1 : 0]!;
        if (calm || clock < smokeAt) return;
        smokeAt = clock + SMOKE_EVERY_MS * (isHigh ? 0.4 : 1);
        air.emit({
            frames: particleTextures.smoke,
            tint: isHigh ? 0x9a948a : 0xc8c4ba,
            alpha: 0.62,
            x: CHIMNEY.x + CHIMNEY.width / 2 + Math.random() * 3,
            y: CHIMNEY.y - 1,
            // The wind takes it to the right, like the clouds and the trees.
            dx: 13 + Math.random() * 6,
            dy: -0.6 - Math.random() * 1.2,
            life: 2.8 + Math.random(),
        });
    };

    /** Small stars around a rare box, so it is seen from far away. */
    const twinkle = (x: number, y: number, clock: number) => {
        if (calm || clock < twinkleAt) return;
        twinkleAt = clock + TWINKLE_EVERY_MS;
        sparks.emit({
            frames: particleTextures.twinkle,
            x: x + (Math.random() - 0.5) * 24,
            y: y + (Math.random() - 0.5) * 22,
            life: 0.55,
        });
    };

    const drawGoods = (goods: Goods, eventId: number, x: number, y: number, box: TimelineBox | null = null) => {
        const texture = goodsTextures.get(goods);
        const left = x - Math.floor(texture.width / 2);
        const top = y - Math.floor(texture.height / 2);
        if (isRare(goods.type)) {
            const light = pool.next(glow);
            light.position.set(x - 14, y - 14);
            light.tint = 0xffffff;
            light.alpha = calm ? 1 : 0.75 + Math.round(Math.sin(Date.now() / 260) * 2) / 8;
            twinkle(x, y, Date.now());
        }
        const shadow = pool.next(texture);
        shadow.position.set(left + 2, top + 2);
        shadow.tint = 0x000000;
        shadow.alpha = 0.3;
        const sprite = pool.next(texture);
        sprite.position.set(left, top);
        sprite.tint = 0xffffff;
        sprite.alpha = 1;
        drawn.push({ eventId, goods, x, y, texture, box });
    };

    const drawBeltBoxes = (now: number) => {
        for (const box of timeline.list()) {
            const caught = source.catches.get(box.slotAt);
            if (caught && now >= caught.at) continue;
            const y = slotY(box.slotAt, now);
            if (y <= BURN_Y) burn(box, y);
            if (y <= BURN_Y || y > belt.height + BELT.top + 12) continue;
            drawGoods(plain(box.type), box.eventId, BELT.center, y, box);
        }
    };

    let linesDrawnAt: number | null = null;
    const drawLines = (now: number) => {
        const catches = [...source.catches.values()].filter(({ at }) => at <= now).sort((a, b) => a.at - b.at);
        const seconds = linesDrawnAt === null ? 0 : Math.max(0, now - linesDrawnAt) / 1000;
        linesDrawnAt = now;
        // The boxes go first: they tell the machines what to show.
        riders.draw(catches, source.handMade, lines, now, seconds, rightEdge(), drawGoods);
        for (const line of lines) {
            const { position } = line;
            line.draw(
                catches.findLast((one) => one.line === position) ?? null,
                source.upcoming.find((one) => one.line === position && one.at > now) ?? null,
                now,
                ({ eventId, type }, x, y) => drawGoods(plain(type), eventId, x, y),
            );
        }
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
        if (carried) {
            sign.visible = false;
            const hand = pointer && toYard(pointer);
            carried.draw(moveOver, hand, calm ? 0 : Date.now(), highlight);
            return;
        }
        const byFinger = touched === null ? null : drawn.findLast(({ eventId }) => eventId === touched);
        const marked = pointer ? boxUnder(pointer) : (byFinger ?? drawn.find(({ box }) => box && box.slotAt === pickedSlot));
        sign.visible = Boolean(marked);
        if (!marked) {
            if (active) showActive(active);
            return;
        }
        const { texture, x, y } = marked;
        const left = x - Math.floor(texture.width / 2);
        highlight.show(`box ${texture.uid}`, [{ texture, x: left, y: y - Math.floor(texture.height / 2) }]);
        const tag = model.goodsTags[goodsKey(marked.goods)];
        if (!tag) return;
        sign.texture = texts.get(`tag ${JSON.stringify(tag)}`, () => drawPriceTag(tag, labelFont));
        const { width, height } = sign.texture;
        const isRoom = x + 14 + width <= rightEdge();
        const beside = isRoom ? x + 14 : x - 14 - width;
        // On a phone there may be no room on either side. Then it stands above the box.
        const top = beside < place.left ? y - height - 14 : y - 8;
        sign.position.set(Math.max(place.left, beside), Math.min(top, scroll - place.top + viewport.height - height - 1));
    };

    const drawAnimals = (clock: number) => {
        const isTwitching = !calm && clock % TWITCH.every < TWITCH.long;
        cat.texture = isTwitching
            ? catTwitch
            : catFrames[Math.floor(clock / (calm ? CAT_BREATH_MS * 2 : CAT_BREATH_MS)) % catFrames.length]!;
        meadow.draw(clock);
        garlands?.draw(clock);
        snowfall?.draw(clock, scroll);
        clouds.forEach((sprite, index) => {
            const { start, top, speed } = CLOUDS[index]!;
            const way = rightEdge() + sprite.width;
            const passed = calm ? 0 : (clock / 1000) * speed;
            sprite.position.set(Math.round(((start * way + passed) % way) - sprite.width), top);
        });
        butterflies.forEach((sprite, index) => {
            const { x, y, speed } = BUTTERFLIES[index]!;
            const time = (clock / 1000) * speed + index * 40;
            sprite.texture = butterflyFrames[Math.floor(clock / 140) % butterflyFrames.length]!;
            sprite.position.set(
                Math.round(rightEdge() * x + Math.sin(time * 0.23) * 90 + Math.sin(time * 0.9) * 12),
                Math.round(viewport.height * y + Math.sin(time * 0.37) * 18 + Math.sin(time * 1.7) * 6),
            );
        });
    };

    app.ticker.add(({ deltaMS }) => {
        const clock = Date.now();
        const seconds = Math.min(deltaMS, 100) / 1000;
        drawFire(clock);
        drawAnimals(clock);
        air.draw(seconds);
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
        sparks.draw(seconds);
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
        setMove: (move) => {
            carried?.destroy();
            carried = null;
            moveOver = null;
            pointer = null;
            for (const line of lines) line.setLiftedSlot(null);
            const line = move && lines[move.from.line - 1];
            const machine = line?.machine(move!.from.slot);
            if (!move || !line || !machine) return;
            carried = new Carried(app, machine.group, move, targetSlot, place.machineX);
            line.setLiftedSlot(move.from.slot);
            world.addChildAt(carried.container, world.getChildIndex(sparkLayer));
        },
        setMoveOver: (place) => {
            moveOver = place;
        },
        setScroll: (top) => {
            scroll = Math.round(top);
            world.y = place.top - scroll;
        },
        setPointer: (point) => {
            pointer = point;
        },
        boxAt: (point, isTouch) => (isTouch ? boxNear : boxUnder)(point),
        setTouched: (eventId) => {
            touched = eventId;
        },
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
            carried?.destroy();
            texts.clear();
            highlight.clear();
            arms.clear();
            meadow.clear();
            garlands?.destroy();
            snowfall?.destroy();
            const { waves, combiner, combinerUp, gears, scannerRests, ...single } = lineTextures;
            goodsTextures.clear();
            const textures = [
                ...[combiner, combinerUp, single, ...Object.values(particleTextures)].flatMap((group) => Object.values<Texture>(group)),
                ...[waves, gears, scannerRests, flames, highFlames, fireLights, catFrames, butterflyFrames].flat(),
            ];
            for (const texture of [...textures, catTwitch, cloudShade, glow, targetSlot, beltTile, background.texture]) texture.destroy(true);
            app.destroy({ removeView: true }, { children: true });
        },
    };
};
