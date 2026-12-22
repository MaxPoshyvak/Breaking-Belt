import type { EventType } from '@my-app/types';
import { EVENT_TYPES } from '@my-app/types';
import { Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { BOX_ART, drawLineBeltTile, LINE_ARROW_GAP, LINE_BELT_HEIGHT, LINE_SPEED, PACK_ART } from '@/entities/belt-event';
import { createPixiApp, resizePixiApp } from '@/shared/lib/pixi/createPixiApp';
import { drawRows, drawSign } from '@/shared/lib/pixi/pixel-art';
import { SpritePool } from '@/shared/lib/pixi/sprite-pool';
import { TextureCache, toTexture } from '@/shared/lib/pixi/texture';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import { drawMarket, drawSafe, drawShelf, drawTruck, drawYard, shelfBox } from './furniture';
import { INTAKE, MARKET, SAFE, safeBox, SHELF, SHELF_PLACES, TRAILER, TRUCK, TRUCK_SIGN } from './layout';

/** One box that can be pressed or dragged. */
export type BoxRef =
    | { from: 'shelf' | 'truck'; type: EventType; packed: boolean }
    | { from: 'safe' | 'truckSafe'; type: EventType; eventId: number };

/**
 * Everything the scene shows, with ready texts. This and the callbacks are the whole contract:
 * another picture of the warehouse can be put in its place without touching the rest of the game.
 */
export interface WarehouseModel {
    shelves: { label: string; count: string; boxes: BoxRef[] }[];
    safe: { label: string; count: string; boxes: BoxRef[] };
    market: { label: string; offer: string };
    truck: { label: string; isHere: boolean; boxes: BoxRef[] };
}

export type Zone = 'truck' | 'market';

export interface WarehouseScene {
    resize: (viewport: Viewport) => void;
    setModel: (model: WarehouseModel) => void;
    boxAt: (x: number, y: number) => BoxRef | null;
    zoneAt: (x: number, y: number) => Zone | null;
    /** Shows a box under the mouse while it is dragged. */
    setDrag: (drag: { box: BoxRef; x: number; y: number } | null) => void;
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
export const SHELF_BOXES = SHELF.perRow * SHELF.rows;
export const TRUCK_BOXES = TRAILER.perRow * TRAILER.rows;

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
    const shelves = SHELF_PLACES.map(({ x, y }) => {
        const sprite = new Sprite();
        sprite.position.set(x, y);
        return sprite;
    });
    const safe = new Sprite();
    safe.position.set(SAFE.x, SAFE.y);
    const market = new Sprite();
    market.position.set(MARKET.x, MARKET.y);
    const truck = new Sprite(truckTexture);
    truck.y = TRUCK.y;
    const truckSign = new Sprite();
    truckSign.position.set(TRUCK_SIGN.x, TRUCK_SIGN.y);
    const boxes = new Container();
    const pool = new SpritePool(boxes);
    const mark = new Graphics();
    const dragged = new Sprite();
    dragged.visible = false;
    app.stage.addChild(yard, intake, ...shelves, safe, market, truck, truckSign, boxes, mark, dragged);

    /** How far the truck has driven away. */
    let away = model.truck.isHere ? 0 : Infinity;
    /** What the truck took with it. */
    let sent: readonly BoxRef[] = [];
    let drawn: Drawn[] = [];
    let pointer: { x: number; y: number } | null = null;

    const textureOf = (box: BoxRef) => ('packed' in box && box.packed ? pack : boxTextures[box.type]);

    const setModel = (next: WarehouseModel) => {
        if (model.truck.isHere && !next.truck.isHere) sent = model.truck.boxes;
        if (next.truck.isHere) sent = [];
        model = next;
        next.shelves.forEach(({ label, count }, index) => {
            const sprite = shelves[index];
            if (sprite) sprite.texture = texts.get(`shelf ${label} ${count}`, () => drawShelf(label, count, labelFont));
        });
        safe.texture = texts.get(`safe ${next.safe.label} ${next.safe.count}`, () =>
            drawSafe(next.safe.label, next.safe.count, labelFont),
        );
        market.texture = texts.get(`market ${next.market.label}`, () =>
            drawMarket(next.market.label, next.market.offer, labelFont),
        );
        truckSign.texture = texts.get(`truck ${next.truck.label}`, () =>
            drawSign(next.truck.label, labelFont, { minWidth: 126 }),
        );
    };

    const resize = (next: Viewport) => {
        const isSame = yard.texture !== Texture.EMPTY && next.width === viewport.width && next.height === viewport.height;
        viewport = next;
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
            const place = SHELF_PLACES[index];
            if (!place) return;
            shelf.boxes.forEach((box, at) => {
                const { x, y } = shelfBox(at);
                draw(box, place.x + x, place.y + y);
            });
        });
        model.safe.boxes.forEach((box, index) => {
            const { x, y } = safeBox(index);
            draw(box, SAFE.x + x, SAFE.y + y);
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

        const marked = pointer && !dragged.visible ? boxUnder(pointer.x, pointer.y) : null;
        mark.visible = marked !== null;
        if (!marked) return;
        const { width, height } = marked.texture;
        const left = marked.x - Math.floor(width / 2) - 1;
        const top = marked.y - Math.floor(height / 2) - 1;
        mark.clear().rect(left + 0.5, top + 0.5, width + 1, height + 1).stroke({ color: '#ffcc57', width: 1 });
    });

    setModel(model);
    resize(viewport);

    return {
        resize,
        setModel,
        boxAt: (x, y) => boxUnder(x, y)?.box ?? null,
        zoneAt: (x, y) => {
            const isIn = (zone: { x: number; y: number; width: number; height: number }) =>
                toArt(x) >= zone.x && toArt(x) < zone.x + zone.width && toArt(y) >= zone.y && toArt(y) < zone.y + zone.height;
            if (isIn(TRUCK)) return 'truck';
            return isIn(MARKET) ? 'market' : null;
        },
        setDrag: (drag) => {
            dragged.visible = drag !== null;
            if (!drag) return;
            dragged.texture = textureOf(drag.box);
            dragged.position.set(
                Math.round(toArt(drag.x) - dragged.texture.width / 2),
                Math.round(toArt(drag.y) - dragged.texture.height / 2),
            );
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
            for (const texture of [...Object.values(boxTextures), pack, truckTexture, beltTile, yard.texture]) texture.destroy(true);
            app.destroy({ removeView: true }, { children: true });
        },
    };
};
