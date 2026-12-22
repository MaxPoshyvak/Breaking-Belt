import type { EventType } from '@my-app/types';
import { EVENT_TYPES } from '@my-app/types';
import { Container, Sprite, Texture, TilingSprite } from 'pixi.js';
import { BOX_ART, drawLineBeltTile, LINE_ARROW_GAP, LINE_BELT_HEIGHT, LINE_SPEED, PACK_ART } from '@/entities/belt-event';
import { createPixiApp, resizePixiApp } from '@/shared/lib/pixi/createPixiApp';
import { Highlight } from '@/shared/lib/pixi/highlight';
import { drawRows, drawSign } from '@/shared/lib/pixi/pixel-art';
import { SpritePool } from '@/shared/lib/pixi/sprite-pool';
import { TextureCache, toTexture } from '@/shared/lib/pixi/texture';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import { drawBay, drawMarket, drawSafe, drawTruck, drawWorkbench, drawYard } from './furniture';
import {
    BAY,
    bayAt,
    boxInBay,
    boxOnCounter,
    INTAKE,
    MARKET,
    marketY,
    SAFE,
    TRAILER,
    TRUCK,
    TRUCK_SIGN,
    WORKBENCH,
} from './layout';

/** One box that can be pressed or dragged. `eventId` is set for a box from the safe. */
export interface BoxRef {
    from: 'shelf' | 'truck' | 'market';
    type: EventType;
    packed: boolean;
    eventId?: number;
}

/**
 * Everything the scene shows, with ready texts. This and the callbacks are the whole contract:
 * another picture of the warehouse can be put in its place without touching the rest of the game.
 */
export interface WarehouseModel {
    /** A bay without a type has empty texts. */
    shelves: { label: string; count: string; boxes: BoxRef[] }[];
    safe: { label: string; isFull: boolean };
    upgradesLabel: string;
    market: { label: string; offer: string; boxes: BoxRef[] };
    truck: { label: string; isHere: boolean; boxes: BoxRef[] };
}

export type Thing = 'safe' | 'upgrades';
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
    setPaused: (isPaused: boolean) => void;
    destroy: () => void;
}

/** A box that comes from the factory. `at` is the belt time when its arm took it. */
export interface Arrival {
    type: EventType;
    packed: boolean;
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
}

const TRUCK_SPEED = 260;
/** A box needs this long to leave the factory on its line. */
const LINE_RIDE_MS = 30_000;
export const BAY_BOXES = BAY.perRow * BAY.rows;
export const TRUCK_BOXES = TRAILER.perRow * TRAILER.rows;
export const MARKET_BOXES = MARKET.places;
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
    const { host, labelFont, calm } = options;
    let { viewport, model } = options;
    const app = await createPixiApp(host, viewport);
    const boxTextures = Object.fromEntries(
        EVENT_TYPES.map((type) => [type, toTexture(drawRows(BOX_ART[type].rows, BOX_ART[type].palette))]),
    ) as Record<EventType, Texture>;
    const pack = toTexture(drawRows(PACK_ART.rows, PACK_ART.palette));
    const truckTexture = toTexture(drawTruck());
    const texts = new TextureCache();

    const yard = new Sprite();
    const beltTile = toTexture(drawLineBeltTile());
    const intake = new TilingSprite({ texture: beltTile, width: INTAKE.width - 1, height: LINE_BELT_HEIGHT });
    intake.y = INTAKE.y + 4;
    const safeTextures = [false, true].map((isFull) => toTexture(drawSafe(isFull)));
    const benchTexture = toTexture(drawWorkbench());
    const bays = Array.from(EVENT_TYPES, (_, index) => {
        const sprite = new Sprite();
        const { x, y } = bayAt(index);
        sprite.position.set(x, y);
        return sprite;
    });
    const safe = new Sprite(safeTextures[0]);
    safe.position.set(SAFE.x, SAFE.y);
    const safeSign = new Sprite();
    const bench = new Sprite(benchTexture);
    bench.position.set(WORKBENCH.x, WORKBENCH.y);
    const benchSign = new Sprite();
    const market = new Sprite();
    market.x = MARKET.x;
    const truck = new Sprite(truckTexture);
    truck.y = TRUCK.y;
    const truckSign = new Sprite();
    truckSign.position.set(TRUCK_SIGN.x, TRUCK_SIGN.y);
    const boxes = new Container();
    const pool = new SpritePool(boxes);
    app.stage.addChild(yard, intake, ...bays, safe, safeSign, bench, benchSign, market, truck, truckSign, boxes);
    const highlight = new Highlight(app.stage);
    const dragged = new Sprite();
    const draggedCount = new Sprite();
    const drag = new Container({ children: [dragged, draggedCount], visible: false });
    app.stage.addChild(drag);

    /** How far the truck has driven away. */
    let away = model.truck.isHere ? 0 : Infinity;
    /** What the truck took with it. */
    let sent: readonly BoxRef[] = [];
    let drawn: Drawn[] = [];
    let active: Thing | null = null;
    let pointer: { x: number; y: number } | null = null;

    const textureOf = (box: BoxRef) => (box.packed ? pack : boxTextures[box.type]);

    const setModel = (next: WarehouseModel) => {
        if (model.truck.isHere && !next.truck.isHere) sent = model.truck.boxes;
        if (next.truck.isHere) sent = [];
        model = next;
        next.shelves.forEach(({ label, count }, index) => {
            const sprite = bays[index];
            if (sprite) sprite.texture = texts.get(`bay ${label} ${count}`, () => drawBay(label, count, labelFont));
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
        resizePixiApp(app, next);
        if (isSame) return;
        const old = yard.texture;
        yard.texture = toTexture(drawYard(next.width, next.height));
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

    const drawIntake = () => {
        const now = options.now();
        if (now === null) return;
        const way = (from: number) => Math.round(((now - from) / 1000) * LINE_SPEED);
        intake.tilePosition.x = way(0) % LINE_ARROW_GAP;
        for (const { type, packed, at } of options.arrivals()) {
            const x = way(at + LINE_RIDE_MS);
            // At the end somebody carries it to the shelf. That is not shown.
            if (x < -10 || x > INTAKE.width - 10) continue;
            const texture = packed ? pack : boxTextures[type];
            pool.next(texture).position.set(x - Math.floor(texture.width / 2), INTAKE.y + 11 - Math.floor(texture.height / 2));
        }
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
            else if (zone === 'truck' && away === 0) highlight.show('truck', [truck]);
            return;
        }
        const marked = pointer && boxUnder(pointer.x, pointer.y);
        if (marked) {
            const { texture, x, y } = marked;
            const place = { x: x - Math.floor(texture.width / 2), y: y - Math.floor(texture.height / 2) };
            highlight.show(`box ${texture.uid}`, [{ texture, ...place }]);
        } else if (active === 'safe') highlight.show('safe', [safe]);
        else if (active === 'upgrades') highlight.show('upgrades', [bench]);
    };

    app.ticker.add(({ deltaMS }) => {
        const farthest = viewport.width - TRUCK.x + 10;
        const step = calm ? Infinity : (deltaMS / 1000) * TRUCK_SPEED;
        away = model.truck.isHere ? Math.max(0, Math.min(away, farthest) - step) : Math.min(farthest, away + step);
        truck.x = TRUCK.x + Math.round(away);
        truck.visible = away < farthest;

        drawn = [];
        pool.begin();
        drawIntake();
        model.shelves.forEach((shelf, index) => {
            const place = bayAt(index);
            shelf.boxes.forEach((box, at) => {
                const { x, y } = boxInBay(at);
                draw(box, place.x + x, place.y + y);
            });
        });
        model.market.boxes.forEach((box, index) => {
            const { x, y } = boxOnCounter(index);
            draw(box, MARKET.x + x, market.y + y);
        });
        const inTrailer = model.truck.isHere ? (away === 0 ? model.truck.boxes : []) : truck.visible ? sent : [];
        inTrailer.forEach((box, index) => {
            const row = Math.floor(index / TRAILER.perRow);
            const x = TRAILER.x + (index % TRAILER.perRow) * TRAILER.stepX + 6 + truck.x - TRUCK.x;
            draw(box, x, TRAILER.y - row * TRAILER.stepY - 18);
        });
        // Boxes on the road can not be pressed.
        if (!model.truck.isHere) drawn = drawn.slice(0, drawn.length - inTrailer.length);
        pool.end();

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
        setPaused: (isPaused) => {
            if (isPaused) app.ticker.stop();
            else app.ticker.start();
        },
        destroy: () => {
            texts.clear();
            highlight.clear();
            for (const texture of [...Object.values(boxTextures), ...safeTextures, benchTexture, pack, truckTexture, beltTile, yard.texture]) texture.destroy(true);
            app.destroy({ removeView: true }, { children: true });
        },
    };
};
