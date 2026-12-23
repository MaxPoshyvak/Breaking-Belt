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
    BAY,
    bayAt,
    bayBoxes,
    boxInBay,
    boxOnCounter,
    MARKET,
    SAFE,
    STAND,
    TRAILER,
    TRUCK,
    VAN,
    VAN_SIGNS,
    warehouseLayout,
    WORKBENCH,
} from './layout';
import { TruckView } from './truck-view';
import { VanView } from './van-view';
import { drawFloorTree, drawMarketSnow, drawTruckSnow, RISE, roadStart, TRUCK_SNOW, wallGarland } from './winter';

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
    /** A finger is less exact than the mouse: with `isTouch` the nearest box counts. */
    boxAt: (x: number, y: number, isTouch: boolean) => BoxRef | null;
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

export const TRUCK_BOXES = TRAILER.perRow * TRAILER.rows;
export const MARKET_BOXES = MARKET.places;
const PIPE_LIGHT_MS = 900;
/** A box that comes out of the pipe falls on its shelf. */
const FALL = { height: 9, long: 260 };
const BLINK = { every: 4_100, long: 130 };
/** The mouse comes out, stops, listens and runs back. */
const MOUSE = { every: 31_000, run: 1_900, wait: 1_600, way: 74 };
/** A box this close to the finger is meant, in art pixels. */
const FINGER = 16;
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
    let place = warehouseLayout(viewport);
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
    const intake = new TilingSprite({ texture: beltTile, width: place.intake.width - 1, height: LINE_BELT_HEIGHT });
    intake.y = place.intake.y + 4;
    const safeTextures = [false, true].map((isFull) => toTexture(drawSafe(isFull)));
    const benchTexture = toTexture(drawWorkbench());
    const rack = new Container();
    const safe = new Sprite(safeTextures[0]);
    safe.position.copyFrom(place.safe);
    const safeSign = new Sprite();
    const bench = new Sprite(benchTexture);
    bench.position.copyFrom(place.workbench);
    const benchSign = new Sprite();
    const stand = new Sprite();
    stand.position.copyFrom(place.stand);
    const standSign = new Sprite();
    const market = new Sprite();
    market.x = place.market.x;
    const eyes = new Sprite(eyesTexture);
    const mouse = new Sprite({ texture: mouseFrames[0], visible: false });
    const sorter = new Sprite(sorterTextures[0]);
    sorter.position.copyFrom(place.sorter);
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
            sound('truckLeaves', place.truck.x + 90);
            if (sent.length > 0) pay(place.truck.x + 70, place.truck.y + 20, place.truck.y + 78);
        },
        onArrive: () => sound('truckArrives', place.truck.x + 90),
        onSmoke: (x, y) =>
            smoke.emit({ frames: particleTextures.smoke, tint: 0x9d9a94, alpha: 0.7, x, y, dx: -16 - Math.random() * 12, dy: -9 - Math.random() * 7, life: 1.1 }),
    }, place.truck);
    const truckSign = new Sprite();
    truckSign.position.copyFrom(place.truckSign);
    const van = new VanView(model.orders?.isHere ?? false, calm, {
        onLeave: () => {
            sound('truckLeaves', place.van.x + 40);
            pay(place.van.x + 40, van.y, van.y + VAN.height - 2);
        },
        onArrive: () => sound('truckArrives', place.van.x + 40),
    }, place.van.x);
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
        tree.position.copyFrom(place.tree);
        const garlands = new Garlands(calm);
        garlands.hang([wallGarland(place)]);
        const marketTexture = toTexture(drawMarketSnow());
        const marketSnow = new Sprite(marketTexture);
        marketSnow.x = place.market.x;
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
                const road = roadStart(place);
                if (snowfall) snowfall.container.y = road.y;
                snowfall?.resize(road.x, width - road.x, height - road.y);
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
                const corner = bayAt(bay, shelves.length, place);
                const { x, y } = boxInBay(at, shelves.length);
                return { box, zone: 'shelf', kind: kindOf(box), index: bay * bayBoxes(shelves.length) + at, x: corner.x + x, y: corner.y + y };
            }),
        ),
        ...counter.boxes.map((box, index) => {
            const { x, y } = boxOnCounter(index);
            return { box, zone: 'market', kind: kindOf(box), index, x: place.market.x + x, y: market.y + y };
        }),
        ...load.boxes.map((box, index) => ({ box, zone: 'truck', kind: kindOf(box), index, ...inTrailer(index) })),
    ];
    const inTrailer = (index: number) => ({
        x: place.truck.x + TRAILER.x + (index % TRAILER.perRow) * TRAILER.stepX + 6,
        y: place.truck.y + TRAILER.y - Math.floor(index / TRAILER.perRow) * TRAILER.stepY - 18,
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
            if (kind.startsWith('event')) return { x: place.safe.x + SAFE.width / 2, y: place.safe.y + SAFE.height / 2 };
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
            const { x, y } = bayAt(index, bays, place);
            sprite.position.set(x, y);
            sprite.texture = texts.get(`bay ${bays} ${label} ${count}`, () => drawBay(label, count, labelFont, bays));
        });
        const signUnder = (sprite: Sprite, label: string, thing: { x: number; y: number; width: number; height: number }) => {
            sprite.texture = texts.get(`sign ${label}`, () => drawSign(label, labelFont));
            sprite.position.set(
                Math.max(4, thing.x + Math.floor((thing.width - sprite.texture.width) / 2)),
                thing.y + thing.height + SIGN_GAP,
            );
        };
        safe.texture = safeTextures[next.safe.isFull ? 1 : 0]!;
        signUnder(safeSign, next.safe.label, { ...SAFE, ...place.safe });
        signUnder(benchSign, next.upgradesLabel, { ...WORKBENCH, ...place.workbench });
        const { types } = next.museum;
        stand.texture = texts.get(`stand ${types.join(' ')}`, () => drawStand(types));
        signUnder(standSign, next.museum.label, { ...STAND, ...place.stand });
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
        place = warehouseLayout(next);
        market.y = place.market.y;
        van.y = place.van.y;
        vanSigns.forEach((sign, index) => sign.position.set(place.van.x + VAN_SIGNS.left, van.y + VAN_SIGNS.top + index * VAN_SIGNS.gap));
        winter?.resize(next);
        resizePixiApp(app, next);
        if (isSame) return;
        const old = yard.texture;
        yard.texture = toTexture(drawYard(next.width, next.height, season, place));
        if (old !== Texture.EMPTY) old.destroy(true);
    };

    const toArt = (value: number) => value / viewport.unit;
    const boxUnder = (x: number, y: number) =>
        drawn.findLast((one) => Math.abs(one.x - toArt(x)) <= 10 && Math.abs(one.y - toArt(y)) <= 9) ?? null;

    const boxNear = (x: number, y: number) => {
        const distance = (one: Drawn) => Math.hypot(one.x - toArt(x), one.y - toArt(y));
        return drawn.filter((one) => distance(one) <= FINGER).sort((a, b) => distance(a) - distance(b))[0] ?? null;
    };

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
        const inside = now - ((place.lineWay + place.sorter.x + 8) / lineSpeed) * 1000;
        for (const { at, ...goods } of options.arrivals()) {
            // The first frame after a pause: these boxes came while nobody was looking.
            if (at <= inside && arrivedUntil !== null && at > arrivedUntil && inside - arrivedUntil < 1_000) {
                inPipe.push({ type: goods.type, start: clock });
                sound('pull', place.sorter.x);
            }
            const x = way(at) - place.lineWay;
            if (x < -10 || at <= inside) continue;
            const texture = goodsTextures.get(goods);
            pool.next(texture).position.set(x - Math.floor(texture.width / 2), place.intake.y + 11 - Math.floor(texture.height / 2));
        }
        arrivedUntil = inside;
    };

    /** The light goes up the pipe, and the box falls on its shelf. */
    const drawPipe = (clock: number) => {
        lightPool.begin();
        for (const { type, start } of inPipe) {
            const share = (clock - start) / PIPE_LIGHT_MS;
            if (share < 1) {
                const y = place.pipe.bottom - 20 - share * (place.pipe.bottom - place.pipe.top - 30);
                lightPool.next(pipeLight).position.set(place.pipe.x + 1, Math.round(y));
            } else {
                falls.set(type, clock);
                sound('load', place.rack.x + (BAY.width * place.rack.columns) / 2);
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
        const x = place.market.x + EYES.x;
        const y = market.y + EYES.y;
        const look = (to: number, from: number) => Math.max(-1, Math.min(1, Math.round((to - from) / 60)));
        const side = pointer ? look(toArt(pointer.x), x) : 0;
        const down = pointer ? Math.max(0, look(toArt(pointer.y), y)) : 0;
        eyes.position.set(x + side, y + down);
        eyes.visible = calm || clock % BLINK.every > BLINK.long;
    };

    const drawMouseRun = (clock: number) => {
        const { every, run, wait, way } = MOUSE;
        const time = clock % every;
        mouse.visible = !calm && time < run * 2 + wait;
        if (!mouse.visible) return;
        const isBack = time > run + wait;
        const share = isBack ? 1 - (time - run - wait) / run : Math.min(1, time / run);
        const isRunning = share < 1;
        mouse.texture = mouseFrames[isRunning ? Math.floor(clock / 90) % 2 : 0]!;
        mouse.scale.x = isBack ? -1 : 1;
        mouse.position.set(Math.round(share * (way + 20)) - 20 + (isBack ? mouseFrames[0]!.width : 0), place.mouseY);
    };

    const zoneUnder = (x: number, y: number): Zone | null => {
        const isIn = (left: number, top: number, width: number, height: number) =>
            toArt(x) >= left && toArt(x) < left + width && toArt(y) >= top && toArt(y) < top + height;
        if (isIn(place.truck.x, place.truckSign.y, TRUCK.width, place.truck.y + TRUCK.height - place.truckSign.y)) return 'truck';
        return isIn(place.market.x, market.y, MARKET.width, MARKET.height) ? 'market' : null;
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
        boxAt: (x, y, isTouch) => (isTouch ? boxNear : boxUnder)(x, y)?.box ?? null,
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
            sound('coins', place.market.x + MARKET.width / 2);
            pay(place.market.x + MARKET.width / 2, market.y + 46, market.y + MARKET.height - 2);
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
