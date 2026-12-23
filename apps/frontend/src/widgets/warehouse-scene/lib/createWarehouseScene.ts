import type { Goods } from '@my-app/engine';
import type { EventType, GoodsType } from '@my-app/types';
import { Container, Sprite, Texture, TilingSprite } from 'pixi.js';
import { drawLineBeltTile, goodsKey, GoodsTextures, LINE_ARROW_GAP, LINE_BELT_HEIGHT } from '@/entities/belt-event';
import { createPixiApp, resizePixiApp } from '@/shared/lib/pixi/createPixiApp';
import { Highlight } from '@/shared/lib/pixi/highlight';
import { drawSign } from '@/shared/lib/pixi/pixel-art';
import { createParticleTextures, Particles } from '@/shared/lib/pixi/particles';
import { SpritePool } from '@/shared/lib/pixi/sprite-pool';
import { TextureCache, toTexture } from '@/shared/lib/pixi/texture';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import type { Season } from '@/shared/lib/season';
import { Garlands, isLitAt } from '@/shared/lib/season/Garlands';
import { Snowfall } from '@/shared/lib/season/Snowfall';
import { playSound, type SoundName } from '@/shared/lib/sound';
import { findFlights, flightAt, type Flight, type Placed } from './flights';
import { drawBay, drawEyes, drawMarket, drawMouse, drawPipeLight, drawSafe, drawSorter, drawStand, drawWorkbench, drawYard, EYES } from './furniture';
import {
    bayAt,
    bayBoxes,
    boxInBay,
    boxOnCounter,
    INTAKE,
    MARKET,
    marketY,
    PIPE,
    RACK,
    SAFE,
    SORTER,
    STAND,
    TRAILER,
    TRUCK,
    TRUCK_SIGN,
    VAN,
    VAN_SIGNS,
    vanY,
    WORKBENCH,
} from './layout';
import { TruckView } from './truck-view';
import { VanView } from './van-view';
import {
    drawFloorTree,
    drawMarketSnow,
    drawTruckSnow,
    FLOOR_TREE,
    RISE,
    ROAD_X,
    TRUCK_SNOW,
    WALL_GARLAND,
} from './winter';

/** One box that can be pressed or dragged. `eventId` is set for a box from the safe. */
export interface BoxRef extends Goods {
    from: 'shelf' | 'truck' | 'market';
    eventId?: number;
}

/**
 * Everything the scene shows, with ready texts. This and the callbacks are the whole contract:
 * another picture of the warehouse can be put in its place without touching the rest of the game.
 */
export interface WarehouseModel {
    /** Speed of the belt from the factory, in art pixels a second. */
    lineSpeed: number;
    /** A bay without a type has empty texts. More than 6 bays are lower, see `layout.ts`. */
    shelves: { label: string; count: string; boxes: BoxRef[] }[];
    safe: { label: string; isFull: boolean };
    upgradesLabel: string;
    /** `types` are the newest pictures. */
    museum: { label: string; types: EventType[] };
    market: { label: string; offer: string; boxes: BoxRef[] };
    truck: { label: string; isHere: boolean; boxes: BoxRef[] };
    /** The second truck. Null until the player gets orders. A higher `delivered` sends it away with one. */
    orders: { label: string; /** Empty when nothing can be delivered yet. */ note: string; isHere: boolean; delivered: number } | null;
}

export type Thing = 'safe' | 'upgrades' | 'museum' | 'orders';
export type Zone = 'truck' | 'market';

export interface WarehouseScene {
    resize: (viewport: Viewport) => void;
    setModel: (model: WarehouseModel) => void;
    boxAt: (x: number, y: number) => BoxRef | null;
    zoneAt: (x: number, y: number) => Zone | null;
    /** Shows boxes under the mouse while they are dragged. */
    setDrag: (drag: { box: BoxRef; count: number; x: number; y: number } | null) => void;
    /** Shows which thing is under the mouse or in focus. */
    setActive: (thing: Thing | null) => void;
    setPointer: (point: { x: number; y: number } | null) => void;
    /** The black market has paid. */
    showPayment: () => void;
    setPaused: (isPaused: boolean) => void;
    destroy: () => void;
}

/** A box that comes from the factory. `at` is the belt time when its arm took it. */
export interface Arrival extends Goods {
    at: number;
}

interface Options {
    /** Belt time, or null while it is not known. */
    now: () => number | null;
    /** Read in every frame. */
    arrivals: () => readonly Arrival[];
    host: HTMLElement;
    viewport: Viewport;
    model: WarehouseModel;
    labelFont: string;
    calm: boolean;
    /** Changes only the look. */
    season: Season | null;
}

/** A box rides this far in the factory before it is seen here, in art pixels. */
const LINE_WAY = 480;
export const TRUCK_BOXES = TRAILER.perRow * TRAILER.rows;
export const MARKET_BOXES = MARKET.places;
const PIPE_LIGHT_MS = 900;
/** A box that comes out of the pipe falls on its shelf. */
const FALL = { height: 9, long: 260 };
const BLINK = { every: 4_100, long: 130 };
/** The mouse comes out, stops, listens and runs back. */
const MOUSE = { every: 31_000, run: 1_900, wait: 1_600, way: 74, y: 222 };
/** Space between a thing on the floor and its sign. */
const SIGN_GAP = 3;

interface Drawn {
    box: BoxRef;
    x: number;
    y: number;
    texture: Texture;
}

/** Draws the warehouse. It knows neither prices nor rules: it only shows the model it gets. */
export const createWarehouseScene = async (options: Options): Promise<WarehouseScene> => {
    const { host, labelFont, calm, season } = options;
    let { viewport, model } = options;
    const app = await createPixiApp(host, viewport);
    const goodsTextures = new GoodsTextures();
    const sorterTextures = [false, true].map((isBusy) => toTexture(drawSorter(isBusy)));
    const pipeLight = toTexture(drawPipeLight());
    const eyesTexture = toTexture(drawEyes());
    const mouseFrames = drawMouse().map(toTexture);
    const particleTextures = createParticleTextures();
    const texts = new TextureCache();

    const yard = new Sprite();
    const beltTile = toTexture(drawLineBeltTile());
    const intake = new TilingSprite({ texture: beltTile, width: INTAKE.width - 1, height: LINE_BELT_HEIGHT });
    intake.y = INTAKE.y + 4;
    const safeTextures = [false, true].map((isFull) => toTexture(drawSafe(isFull)));
    const benchTexture = toTexture(drawWorkbench());
    const rack = new Container();
    const safe = new Sprite(safeTextures[0]);
    safe.position.set(SAFE.x, SAFE.y);
    const safeSign = new Sprite();
    const bench = new Sprite(benchTexture);
    bench.position.set(WORKBENCH.x, WORKBENCH.y);
    const benchSign = new Sprite();
    const stand = new Sprite();
    stand.position.set(STAND.x, STAND.y);
    const standSign = new Sprite();
    const market = new Sprite();
    market.x = MARKET.x;
    const eyes = new Sprite(eyesTexture);
    const mouse = new Sprite({ texture: mouseFrames[0], visible: false });
    const sorter = new Sprite(sorterTextures[0]);
    sorter.position.set(SORTER.x, SORTER.y);
    const lights = new Container();
    const lightPool = new SpritePool(lights);
    const smokeLayer = new Container();
    const smoke = new Particles(smokeLayer);
    const coinLayer = new Container();
    const coins = new Particles(coinLayer);
    const sound = (name: SoundName, x: number) => playSound(name, { pan: (x / viewport.width) * 2 - 1 });
    const pay = (x: number, y: number, floor: number) => {
        if (calm) return;
        for (let i = 0; i < 16; i++) {
            coins.emit({
                frames: particleTextures.coin,
                x: x + (Math.random() - 0.5) * 60,
                y,
                dx: (Math.random() - 0.5) * 90,
                dy: -70 - Math.random() * 70,
                gravity: 260,
                floor: floor + Math.random() * 6,
                delay: i * 0.025,
                life: 1.1 + Math.random() * 0.5,
            });
        }
    };
    const truck = new TruckView(model.truck.isHere, calm, {
        onLeave: () => {
            sound('truckLeaves', TRUCK.x + 90);
            if (sent.length > 0) pay(TRUCK.x + 70, TRUCK.y + 20, TRUCK.y + 78);
        },
        onArrive: () => sound('truckArrives', TRUCK.x + 90),
        onSmoke: (x, y) =>
            smoke.emit({ frames: particleTextures.smoke, tint: 0x9d9a94, alpha: 0.7, x, y, dx: -16 - Math.random() * 12, dy: -9 - Math.random() * 7, life: 1.1 }),
    });
    const truckSign = new Sprite();
    truckSign.position.set(TRUCK_SIGN.x, TRUCK_SIGN.y);
    const van = new VanView(model.orders?.isHere ?? false, calm, {
        onLeave: () => {
            sound('truckLeaves', VAN.x + 40);
            pay(VAN.x + 40, van.y, van.y + VAN.height - 2);
        },
        onArrive: () => sound('truckArrives', VAN.x + 40),
    });
    const vanSigns = [new Sprite(), new Sprite()] as const;
    const boxes = new Container();
    const pool = new SpritePool(boxes);
    app.stage.addChild(yard, mouse, intake, rack, safe, safeSign, bench, benchSign, stand, standSign, market, eyes, van.container, ...vanSigns, truck.back, truckSign, boxes, truck.front, sorter, lights, smokeLayer);
    const winter = season === 'newYear' ? createWinter() : null;
    const highlight = new Highlight(app.stage);
    const dragged = new Sprite();
    const draggedCount = new Sprite();
    const drag = new Container({ children: [dragged, draggedCount], visible: false });
    app.stage.addChild(coinLayer, drag);

    /** The New Year look: a tree, lights and snow. */
    function createWinter() {
        const trees = [false, true].map((isLit) => toTexture(drawFloorTree(isLit)));
        const tree = new Sprite(trees[1]);
        tree.position.set(FLOOR_TREE.x, FLOOR_TREE.y);
        const garlands = new Garlands(calm);
        garlands.hang([WALL_GARLAND]);
        const marketTexture = toTexture(drawMarketSnow());
        const marketSnow = new Sprite(marketTexture);
        marketSnow.x = MARKET.x;
        const truckTextures = TRUCK_SNOW.map((part) => toTexture(drawTruckSnow(part)));
        TRUCK_SNOW.forEach(({ x, y }, index) => truck.putOn(truckTextures[index]!, x, y - RISE));
        const snowfall = calm ? null : new Snowfall();
        app.stage.addChildAt(garlands.container, app.stage.getChildIndex(yard) + 1);
        app.stage.addChildAt(tree, app.stage.getChildIndex(mouse));
        app.stage.addChildAt(marketSnow, app.stage.getChildIndex(market) + 1);
        // Behind the truck and the market, so it never covers their texts.
        if (snowfall) app.stage.addChildAt(snowfall.container, app.stage.getChildIndex(market));
        return {
            resize: ({ width, height }: Viewport) => {
                marketSnow.y = market.y - RISE;
                snowfall?.resize(ROAD_X, width - ROAD_X, height);
            },
            draw: () => {
                const clock = Date.now();
                garlands.draw(clock);
                snowfall?.draw(clock);
                if (!calm) tree.texture = trees[isLitAt(clock, 1) ? 1 : 0]!;
            },
            destroy: () => {
                garlands.destroy();
                snowfall?.destroy();
                for (const texture of [...trees, ...truckTextures, marketTexture]) texture.destroy(true);
            },
        };
    }

    /** What the truck took with it. */
    let sent: readonly BoxRef[] = [];
    let drawn: Drawn[] = [];
    let active: Thing | null = null;
    let pointer: { x: number; y: number } | null = null;
    let flights: Flight[] = [];
    /** Where the player let a box go. It flies from there and not from its shelf. */
    let droppedAt: { x: number; y: number; at: number } | null = null;
    /** Boxes in the pipe: when each one started and what it is. */
    let inPipe: { type: GoodsType; start: number }[] = [];
    let arrivedUntil: number | null = null;
    const falls = new Map<GoodsType, number>();

    const textureOf = ({ type, scanned, packed }: Goods) => goodsTextures.get({ type, scanned, packed });

    const kindOf = (box: BoxRef) => (box.eventId === undefined ? goodsKey(box) : `event-${box.eventId}`);

    /** Every box that is seen in the shelves, in the truck and on the counter, with the middle of its place. */
    const placesOf = ({ shelves, truck: load, market: counter }: WarehouseModel): (Placed & { box: BoxRef })[] => [
        ...shelves.flatMap((shelf, bay) =>
            shelf.boxes.map((box, at) => {
                const place = bayAt(bay, shelves.length);
                const { x, y } = boxInBay(at, shelves.length);
                return { box, zone: 'shelf', kind: kindOf(box), index: bay * bayBoxes(shelves.length) + at, x: place.x + x, y: place.y + y };
            }),
        ),
        ...counter.boxes.map((box, index) => {
            const { x, y } = boxOnCounter(index);
            return { box, zone: 'market', kind: kindOf(box), index, x: MARKET.x + x, y: market.y + y };
        }),
        ...load.boxes.map((box, index) => ({ box, zone: 'truck', kind: kindOf(box), index, ...inTrailer(index) })),
    ];
    const inTrailer = (index: number) => ({
        x: TRAILER.x + (index % TRAILER.perRow) * TRAILER.stepX + 6,
        y: TRAILER.y - Math.floor(index / TRAILER.perRow) * TRAILER.stepY - 18,
    });

    /** Boxes do not jump from place to place, they fly. */
    const startFlights = (next: WarehouseModel) => {
        const clock = performance.now();
        const before = placesOf(model);
        const isDropped = droppedAt !== null && clock - droppedAt.at < 200;
        flights = flights.filter(({ start }) => clock - start < 1_000);
        // The truck drives away with its boxes: they do not go back.
        if (calm || model.truck.isHere !== next.truck.isHere) return;
        const found = findFlights(before, placesOf(next), clock, (kind, to) => {
            // A new box on a shelf comes out of the pipe.
            if (to === 'shelf') return null;
            if (kind.startsWith('event')) return { x: SAFE.x + SAFE.width / 2, y: SAFE.y + SAFE.height / 2 };
            return before.findLast((one) => one.zone === 'shelf' && one.kind === kind) ?? null;
        });
        flights.push(...(isDropped ? found.map((one) => ({ ...one, from: { x: droppedAt!.x, y: droppedAt!.y } })) : found));
        if (found.length > 0 && isDropped) droppedAt = null;
    };

    const setModel = (next: WarehouseModel) => {
        startFlights(next);
        if (model.truck.isHere && !next.truck.isHere) sent = model.truck.boxes;
        if (next.truck.isHere) sent = [];
        if (next.orders && model.orders && next.orders.delivered > model.orders.delivered) van.leave();
        model = next;
        van.setWanted(next.orders?.isHere ?? false);
        [next.orders?.label ?? '', next.orders?.note ?? ''].forEach((text, index) => {
            const sign = vanSigns[index]!;
            sign.visible = text !== '';
            const color = index === 1 ? '#4a422c' : undefined;
            if (text) sign.texture = texts.get(`van ${index} ${text}`, () => drawSign(text, labelFont, { color }));
        });
        truck.setHere(next.truck.isHere);
        const bays = next.shelves.length;
        while (rack.children.length > bays) rack.children.at(-1)!.destroy();
        while (rack.children.length < bays) rack.addChild(new Sprite());
        next.shelves.forEach(({ label, count }, index) => {
            const sprite = rack.children[index] as Sprite;
            const { x, y } = bayAt(index, bays);
            sprite.position.set(x, y);
            sprite.texture = texts.get(`bay ${bays} ${label} ${count}`, () => drawBay(label, count, labelFont, bays));
        });
        const signUnder = (sprite: Sprite, label: string, thing: typeof SAFE) => {
            sprite.texture = texts.get(`sign ${label}`, () => drawSign(label, labelFont));
            sprite.position.set(
                Math.max(4, thing.x + Math.floor((thing.width - sprite.texture.width) / 2)),
                thing.y + thing.height + SIGN_GAP,
            );
        };
        safe.texture = safeTextures[next.safe.isFull ? 1 : 0]!;
        signUnder(safeSign, next.safe.label, SAFE);
        signUnder(benchSign, next.upgradesLabel, WORKBENCH);
        const { types } = next.museum;
        stand.texture = texts.get(`stand ${types.join(' ')}`, () => drawStand(types));
        signUnder(standSign, next.museum.label, STAND);
        market.texture = texts.get(`market ${next.market.label} ${next.market.offer}`, () =>
            drawMarket(next.market.label, next.market.offer, labelFont),
        );
        truckSign.texture = texts.get(`truck ${next.truck.label}`, () =>
            drawSign(next.truck.label, labelFont, { minWidth: 126 }),
        );
    };

    const resize = (next: Viewport) => {
        const isSame = yard.texture !== Texture.EMPTY && next.width === viewport.width && next.height === viewport.height;
        viewport = next;
        market.y = marketY(next.unit);
        van.y = vanY(next.unit);
        vanSigns.forEach((sign, index) => sign.position.set(VAN_SIGNS.x, van.y + VAN_SIGNS.top + index * VAN_SIGNS.gap));
        winter?.resize(next);
        resizePixiApp(app, next);
        if (isSame) return;
        const old = yard.texture;
        yard.texture = toTexture(drawYard(next.width, next.height, season));
        if (old !== Texture.EMPTY) old.destroy(true);
    };

    const toArt = (value: number) => value / viewport.unit;
    const boxUnder = (x: number, y: number) =>
        drawn.findLast((one) => Math.abs(one.x - toArt(x)) <= 10 && Math.abs(one.y - toArt(y)) <= 9) ?? null;

    const draw = (box: BoxRef, x: number, y: number) => {
        const texture = textureOf(box);
        const sprite = pool.next(texture);
        sprite.position.set(x - Math.floor(texture.width / 2), y - Math.floor(texture.height / 2));
        drawn.push({ box, x, y, texture });
    };

    const drawIntake = (clock: number) => {
        const now = options.now();
        if (now === null) return;
        const { lineSpeed } = model;
        const way = (from: number) => Math.round(((now - from) / 1000) * lineSpeed);
        intake.tilePosition.x = way(0) % LINE_ARROW_GAP;
        /** Boxes that were taken before this moment have come to the end of the belt. */
        const inside = now - ((LINE_WAY + SORTER.x + 8) / lineSpeed) * 1000;
        for (const { at, ...goods } of options.arrivals()) {
            // The first frame after a pause: these boxes came while nobody was looking.
            if (at <= inside && arrivedUntil !== null && at > arrivedUntil && inside - arrivedUntil < 1_000) {
                inPipe.push({ type: goods.type, start: clock });
                sound('pull', SORTER.x);
            }
            const x = way(at) - LINE_WAY;
            if (x < -10 || at <= inside) continue;
            const texture = goodsTextures.get(goods);
            pool.next(texture).position.set(x - Math.floor(texture.width / 2), INTAKE.y + 11 - Math.floor(texture.height / 2));
        }
        arrivedUntil = inside;
    };

    /** The light goes up the pipe, and the box falls on its shelf. */
    const drawPipe = (clock: number) => {
        lightPool.begin();
        for (const { type, start } of inPipe) {
            const share = (clock - start) / PIPE_LIGHT_MS;
            if (share < 1) {
                const y = PIPE.bottom - 20 - share * (PIPE.bottom - PIPE.top - 30);
                lightPool.next(pipeLight).position.set(PIPE.x + 1, Math.round(y));
            } else {
                falls.set(type, clock);
                sound('load', RACK.x + 180);
            }
        }
        lightPool.end();
        sorter.texture = sorterTextures[inPipe.some(({ start }) => clock - start < 450) ? 1 : 0]!;
        inPipe = inPipe.filter(({ start }) => clock - start < PIPE_LIGHT_MS);
    };

    const drawBoxes = (clock: number) => {
        const places = bayBoxes(model.shelves.length);
        const flying: (() => void)[] = [];
        for (const { box, zone, index, x, y } of placesOf(model)) {
            // Boxes ride with the truck, see below.
            if (zone === 'truck' && !truck.isParked) continue;
            const flight = flights.find((one) => one.zone === zone && one.index === index);
            const position = flight && flightAt(flight, { x, y }, clock);
            if (position) {
                // Over everything that stands still.
                if (position.hasStarted) flying.push(() => draw(box, position.x, position.y));
                continue;
            }
            if (flight) {
                flights.splice(flights.indexOf(flight), 1);
                sound('load', x);
            }
            const shelf = zone === 'shelf' ? model.shelves[Math.floor(index / places)]! : null;
            const fallen = shelf && shelf.boxes.length - 1 === index % places ? clock - (falls.get(box.type) ?? -Infinity) : Infinity;
            draw(box, x, y - (fallen < FALL.long && !calm ? Math.round((1 - (fallen / FALL.long) ** 2) * FALL.height) : 0));
        }
        for (const show of flying) show();
        // Boxes on the road can not be pressed.
        const pressable = drawn;
        drawn = [];
        if (!model.truck.isHere && truck.isVisible) {
            sent.forEach((box, index) => {
                const { x, y } = inTrailer(index);
                draw(box, x + truck.shift, y - truck.shake);
            });
        }
        drawn = pressable;
    };

    /** The dealer follows the mouse with the eyes, and sometimes blinks. */
    const drawDealer = (clock: number) => {
        const x = MARKET.x + EYES.x;
        const y = market.y + EYES.y;
        const look = (to: number, from: number) => Math.max(-1, Math.min(1, Math.round((to - from) / 60)));
        const side = pointer ? look(toArt(pointer.x), x) : 0;
        const down = pointer ? Math.max(0, look(toArt(pointer.y), y)) : 0;
        eyes.position.set(x + side, y + down);
        eyes.visible = calm || clock % BLINK.every > BLINK.long;
    };

    const drawMouseRun = (clock: number) => {
        const { every, run, wait, way, y } = MOUSE;
        const time = clock % every;
        mouse.visible = !calm && time < run * 2 + wait;
        if (!mouse.visible) return;
        const isBack = time > run + wait;
        const share = isBack ? 1 - (time - run - wait) / run : Math.min(1, time / run);
        const isRunning = share < 1;
        mouse.texture = mouseFrames[isRunning ? Math.floor(clock / 90) % 2 : 0]!;
        mouse.scale.x = isBack ? -1 : 1;
        mouse.position.set(Math.round(share * (way + 20)) - 20 + (isBack ? mouseFrames[0]!.width : 0), y);
    };

    const zoneUnder = (x: number, y: number): Zone | null => {
        const isIn = (left: number, top: number, width: number, height: number) =>
            toArt(x) >= left && toArt(x) < left + width && toArt(y) >= top && toArt(y) < top + height;
        if (isIn(TRUCK.x, TRUCK_SIGN.y, TRUCK.width, TRUCK.y + TRUCK.height - TRUCK_SIGN.y)) return 'truck';
        return isIn(MARKET.x, market.y, MARKET.width, MARKET.height) ? 'market' : null;
    };

    /** The place where the dragged box will go, the box under the mouse, or a thing that can be opened. */
    const showHighlight = () => {
        highlight.hide();
        if (drag.visible) {
            const zone = pointer && zoneUnder(pointer.x, pointer.y);
            if (zone === 'market') highlight.show(`market ${market.texture.uid}`, [market]);
            else if (zone === 'truck' && truck.isParked) highlight.show('truck', truck.parts);
            return;
        }
        const marked = pointer && boxUnder(pointer.x, pointer.y);
        if (marked) {
            const { texture, x, y } = marked;
            const place = { x: x - Math.floor(texture.width / 2), y: y - Math.floor(texture.height / 2) };
            highlight.show(`box ${texture.uid}`, [{ texture, ...place }]);
        } else if (active === 'safe') highlight.show('safe', [safe]);
        else if (active === 'upgrades') highlight.show('upgrades', [bench]);
        else if (active === 'museum') highlight.show(`museum ${stand.texture.uid}`, [stand]);
        else if (active === 'orders' && van.isParked) highlight.show('orders', van.parts);
    };

    app.ticker.add(({ deltaMS }) => {
        const seconds = Math.min(deltaMS, 100) / 1000;
        const clock = performance.now();
        truck.draw(seconds, clock, viewport.width);
        van.draw(seconds, clock, viewport.width);
        drawn = [];
        pool.begin();
        drawIntake(clock);
        drawBoxes(clock);
        pool.end();
        drawPipe(clock);
        drawDealer(clock);
        drawMouseRun(clock);
        winter?.draw();
        smoke.draw(seconds);
        coins.draw(seconds);
        showHighlight();
    });

    setModel(model);
    resize(viewport);

    return {
        resize,
        setModel,
        boxAt: (x, y) => boxUnder(x, y)?.box ?? null,
        zoneAt: zoneUnder,
        setDrag: (next) => {
            // Released here: if the box finds a new place, it flies from this point.
            if (!next && drag.visible && pointer) droppedAt = { x: toArt(pointer.x), y: toArt(pointer.y), at: performance.now() };
            drag.visible = next !== null;
            if (!next) return;
            pointer = { x: next.x, y: next.y };
            dragged.texture = textureOf(next.box);
            drag.position.set(
                Math.round(toArt(next.x) - dragged.texture.width / 2),
                Math.round(toArt(next.y) - dragged.texture.height / 2),
            );
            draggedCount.visible = next.count > 1;
            const label = `×${next.count}`;
            draggedCount.texture = texts.get(`count ${label}`, () => drawSign('', labelFont, { value: label }));
            draggedCount.position.set(dragged.texture.width - 2, dragged.texture.height - 8);
        },
        setActive: (thing) => {
            active = thing;
        },
        setPointer: (point) => {
            pointer = point;
        },
        showPayment: () => {
            sound('coins', MARKET.x + MARKET.width / 2);
            pay(MARKET.x + MARKET.width / 2, market.y + 46, market.y + MARKET.height - 2);
        },
        setPaused: (isPaused) => {
            if (isPaused) app.ticker.stop();
            else app.ticker.start();
        },
        destroy: () => {
            texts.clear();
            goodsTextures.clear();
            highlight.clear();
            truck.destroy();
            van.destroy();
            winter?.destroy();
            const textures = [
                ...Object.values(particleTextures).flatMap((group) => Object.values<Texture>(group)),
                ...[safeTextures, sorterTextures, mouseFrames].flat(),
            ];
            for (const texture of [...textures, benchTexture, pipeLight, eyesTexture, beltTile, yard.texture]) texture.destroy(true);
            app.destroy({ removeView: true }, { children: true });
        },
    };
};
