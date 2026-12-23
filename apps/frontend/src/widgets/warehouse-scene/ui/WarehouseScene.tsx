'use client';

import { isTruckHere, truckSlots } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent } from 'react';
import type { BeltTimeline } from '@/entities/belt-event';
import { useFactory, useFactoryStore, useMuseum, type FactorySnapshot } from '@/entities/factory';
import { useMe } from '@/entities/user';
import { useDeliveredCount } from '@/features/deliver-order';
import {
    countIn,
    EMPTY_LOAD,
    keepInStock,
    setCount,
    setSafeItem,
    takeOut,
    type Load,
} from '@/features/sell-boxes';
import { LABEL } from '@/shared/lib/pixi/pixel-art';
import { layoutKey, type Viewport } from '@/shared/lib/pixi/viewport';
import { seasonAt } from '@/shared/lib/season';
import { Button } from '@/shared/ui/Button';
import type { BoxRef, Thing, WarehouseScene as Scene, Zone } from '../lib/createWarehouseScene';
import { MARKET, SAFE, STAND, VAN, warehouseLayout, WORKBENCH } from '../lib/layout';
import { AmountSwitch, type Amount } from './AmountSwitch';
import { SafeDialog } from './SafeDialog';
import { SaleDialog } from './SaleDialog';
import { SellButton } from './SellButton';
import { TruckPanel } from './TruckPanel';
import { UpgradesDialog } from './UpgradesDialog';
import { useWarehouseModel } from './useWarehouseModel';

interface Props {
    timeline: BeltTimeline;
    viewport: Viewport;
    /** Font of the signs inside the scene. */
    labelFont: string;
    /** The player looks at the factory, so nothing here can be pressed. */
    isAway: boolean;
    /** Out of sight completely: does not draw. */
    isPaused: boolean;
    onOpenBox: (eventId: number) => void;
    onOpenOrders: () => void;
    onOpenMuseum: () => void;
}

/** A shorter move is a click. In CSS pixels. */
const DRAG_PX = { mouse: 6, finger: 10 };
/** A dragged box is seen above the finger and not under it. */
const LIFT_PX = 30;
/** Near the top and the bottom of the screen a dragged box scrolls the warehouse. In CSS pixels. */
const SCROLL_EDGE = { size: 90, step: 7 };
/** The scene is built this long after the factory, so it is ready before the player looks at it. */
const BUILD_AFTER_MS = 1_500;

const at = (left: number, top: number, width: number, height?: number): CSSProperties => ({
    left: `calc(var(--u) * ${left})`,
    top: `calc(var(--u) * ${top})`,
    width: `calc(var(--u) * ${width})`,
    height: height && `calc(var(--u) * ${height})`,
});

interface Point {
    x: number;
    y: number;
}
type Panel = 'safe' | 'upgrades' | 'truck' | 'market';

const Content = ({ timeline, viewport, labelFont, isPaused, onOpenBox, onOpenOrders, onOpenMuseum, snapshot }: Props & { snapshot: FactorySnapshot }) => {
    const { factory } = snapshot;
    const isGuest = useMe(snapshot.isSaved)?.isGuest;
    const store = useFactoryStore();
    const t = useTranslations('warehouse');
    const host = useRef<HTMLDivElement>(null);
    const scene = useRef<Scene | null>(null);
    const press = useRef<{ box: BoxRef; x: number; y: number; isDrag: boolean; isTouch: boolean; client: Point } | null>(null);
    const [isTouchDrag, setIsTouchDrag] = useState(false);
    const place = warehouseLayout(viewport);
    const placeKey = layoutKey(viewport);
    const [amount, setAmount] = useState<Amount>(1);
    const [chosen, setChosen] = useState({ truck: EMPTY_LOAD, market: EMPTY_LOAD });
    const [panel, setPanel] = useState<Panel | null>(null);

    const isHere = isTruckHere(factory, factory.settledAt);
    if (!isHere && chosen.truck !== EMPTY_LOAD) setChosen({ ...chosen, truck: EMPTY_LOAD });
    // Boxes may be gone after a sale in another tab, or with the button on the other screen.
    const truck = isHere ? keepInStock(chosen.truck, factory) : EMPTY_LOAD;
    const market = keepInStock(chosen.market, takeOut(factory, truck));
    const loads = { truck, market };
    /** What each way of selling can still take from: everything that the other one does not have. */
    const stock = { truck: takeOut(factory, market), market: takeOut(factory, truck) };
    const places = { truck: truckSlots(factory), market: Infinity };
    const onWall = useMuseum(snapshot.isSaved).data?.pictures.map(({ type }) => type) ?? [];
    const model = useWarehouseModel(factory, truck, market, useDeliveredCount(), onWall, place.lowBays);
    const modelKey = JSON.stringify(model);

    const create = useEffectEvent(async (element: HTMLDivElement) => {
        const [{ createWarehouseScene }] = await Promise.all([
            import('../lib/createWarehouseScene'),
            document.fonts.load(`${LABEL.size}px ${labelFont}`, 'AaҐґЇї').catch(() => []),
        ]);
        return createWarehouseScene({
            host: element,
            now: () => timeline.now(Date.now()),
            arrivals: () =>
                [...store.catches.values()].flatMap(({ at, to, stored }) => (to === 'warehouse' && stored ? { ...stored, at } : [])),
            viewport,
            model,
            labelFont,
            calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            season: seasonAt(Date.now()),
        });
    });
    const syncScene = useEffectEvent((created: Scene) => {
        created.resize(viewport);
        created.setModel(model);
        created.setPaused(isPaused);
    });

    useEffect(() => {
        let isGone = false;
        const element = host.current;
        if (!element) return;
        void create(element).then((created) => {
            if (isGone) return created.destroy();
            scene.current = created;
            syncScene(created);
        });
        return () => {
            isGone = true;
            scene.current?.destroy();
            scene.current = null;
        };
    }, [placeKey]);
    useEffect(() => scene.current?.resize(viewport), [viewport]);
    useEffect(() => {
        if (scene.current) scene.current.setModel(model);
        // The key says everything about the model.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [modelKey]);
    useEffect(() => {
        scene.current?.setPaused(isPaused);
    }, [isPaused]);

    /** How many boxes like this one move now. */
    const countOf = (box: BoxRef): number => {
        if (box.eventId !== undefined) return 1;
        const has = box.from === 'shelf' ? countIn(takeOut(stock.truck, truck).stacks, box) : countIn(loads[box.from].stacks, box);
        return amount === 'all' ? has : Math.min(amount, has);
    };
    const add = (load: Load, zone: Zone, box: BoxRef, count: number): Load =>
        box.eventId === undefined
            ? setCount(load, stock[zone], box, countIn(load.stacks, box) + count, places[zone])
            : setSafeItem(load, box.eventId, count > 0, places[zone]);

    /** Puts boxes into the truck or on the counter. Null means back on the shelf. */
    const move = (box: BoxRef, to: Zone | null) => {
        if (to === box.from || (to === 'truck' && !isHere)) return;
        const count = countOf(box);
        const next = { ...loads };
        if (box.from !== 'shelf') next[box.from] = add(next[box.from], box.from, box, -count);
        if (to) {
            // The stock is counted again: the box may have just left the other place.
            const free = takeOut(factory, next[to === 'truck' ? 'market' : 'truck']);
            next[to] =
                box.eventId === undefined
                    ? setCount(next[to], free, box, countIn(next[to].stacks, box) + count, places[to])
                    : setSafeItem(next[to], box.eventId, true, places[to]);
        }
        setChosen(next);
    };
    /** A click carries boxes to the truck, or to the black market while there is no truck. */
    const onBoxClick = (box: BoxRef) => move(box, box.from !== 'shelf' ? null : isHere ? 'truck' : 'market');

    /** From the window to the picture. It can be scrolled, and it starts lower when the bar at the top is taller than usual. */
    const pointOf = ({ x, y }: Point): Point => {
        const corner = host.current?.getBoundingClientRect();
        return { x: x - (corner?.left ?? 0), y: y - (corner?.top ?? 0) };
    };
    /** Where the dragged box is. */
    const handOf = ({ client, isTouch }: { client: Point; isTouch: boolean }): Point => {
        const { x, y } = pointOf(client);
        return { x, y: isTouch ? y - LIFT_PX : y };
    };
    const showDrag = () => {
        const held = press.current;
        if (held?.isDrag) scene.current?.setDrag({ box: held.box, count: countOf(held.box), ...handOf(held) });
    };
    const scrollWithDrag = useEffectEvent(() => {
        const held = press.current;
        const area = host.current?.closest('section');
        if (!held?.isDrag || !held.isTouch || !area) return;
        const { top, bottom } = area.getBoundingClientRect();
        const before = area.scrollTop;
        if (held.client.y > bottom - SCROLL_EDGE.size) area.scrollTop += SCROLL_EDGE.step;
        else if (held.client.y < top + SCROLL_EDGE.size) area.scrollTop -= SCROLL_EDGE.step;
        if (area.scrollTop !== before) showDrag();
    });
    useEffect(() => {
        if (!isTouchDrag) return;
        let frame = 0;
        const step = () => {
            scrollWithDrag();
            frame = requestAnimationFrame(step);
        };
        step();
        return () => cancelAnimationFrame(frame);
    }, [isTouchDrag]);

    // A finger that starts on a box drags it, and anywhere else it scrolls. The browser has to know that at once,
    // and only a listener that is not passive can tell it.
    const keepForDrag = useEffectEvent((event: TouchEvent) => {
        const [finger] = event.touches;
        if (!finger || event.touches.length > 1) return;
        const { x, y } = pointOf({ x: finger.clientX, y: finger.clientY });
        if (scene.current?.boxAt(x, y, true)) event.preventDefault();
    });
    useEffect(() => {
        const element = host.current;
        const onTouchStart = (event: TouchEvent) => keepForDrag(event);
        element?.addEventListener('touchstart', onTouchStart, { passive: false });
        return () => element?.removeEventListener('touchstart', onTouchStart);
    }, []);

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        const client = { x: event.clientX, y: event.clientY };
        const { x, y } = pointOf(client);
        const isTouch = event.pointerType !== 'mouse';
        // The second finger does not take a box out of the first one.
        if (press.current) return event.stopPropagation();
        const box = event.button === 0 && scene.current?.boxAt(x, y, isTouch);
        if (!box) return;
        press.current = { box, x: client.x, y: client.y, isDrag: false, isTouch, client };
        event.currentTarget.setPointerCapture(event.pointerId);
        // A box moves with the finger, not the whole screen.
        event.stopPropagation();
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const client = { x: event.clientX, y: event.clientY };
        const held = press.current;
        if (!held) {
            const { x, y } = pointOf(client);
            scene.current?.setPointer({ x, y });
            const isActive = scene.current?.boxAt(x, y, false);
            event.currentTarget.style.cursor = isActive ? 'grab' : '';
            return;
        }
        held.client = client;
        held.isDrag ||= Math.hypot(client.x - held.x, client.y - held.y) > DRAG_PX[held.isTouch ? 'finger' : 'mouse'];
        if (!held.isDrag) return;
        showDrag();
        if (held.isTouch) setIsTouchDrag(true);
    };
    const release = () => {
        const held = press.current;
        press.current = null;
        setIsTouchDrag(false);
        scene.current?.setDrag(null);
        // There is no finger over the picture any more.
        if (held?.isTouch) scene.current?.setPointer(null);
        return held;
    };
    const onPointerUp = () => {
        const held = release();
        if (!held) return;
        const { x, y } = handOf(held);
        if (held.isDrag) move(held.box, scene.current?.zoneAt(x, y) ?? null);
        else onBoxClick(held.box);
    };

    const highlight = (thing: Thing) => ({
        onPointerEnter: () => scene.current?.setActive(thing),
        onPointerLeave: () => scene.current?.setActive(null),
        onFocus: (event: FocusEvent) => event.currentTarget.matches(':focus-visible') && scene.current?.setActive(thing),
        onBlur: () => scene.current?.setActive(null),
    });
    const thing = (name: Thing, label: string, place: CSSProperties, onOpen: () => void) => (
        <button
            type="button"
            aria-label={label}
            aria-haspopup="dialog"
            className="absolute cursor-pointer outline-none"
            style={place}
            onClick={onOpen}
            {...highlight(name)}
        />
    );
    /** A little wider than the picture, and with the sign below it. */
    const around = ({ width, height }: typeof SAFE, { x, y }: Point) => at(x - 4, y, width + 8, height + 18);
    const close = () => setPanel(null);
    const sideOf = (zone: Zone) => ({ snapshot: { ...snapshot, factory: stock[zone] }, load: loads[zone] });
    return (
        <>
            <div
                ref={host}
                aria-hidden
                className={`absolute inset-0 overflow-hidden ${viewport.phone ? 'touch-pan-y' : 'touch-none'}`}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={release}
                onPointerLeave={() => scene.current?.setPointer(null)}
            />
            {thing('safe', model.safe.label, around(SAFE, place.safe), () => setPanel('safe'))}
            {thing('upgrades', model.upgradesLabel, around(WORKBENCH, place.workbench), () => setPanel('upgrades'))}
            {thing('museum', model.museum.label, around(STAND, place.stand), onOpenMuseum)}
            {model.orders &&
                thing(
                    'orders',
                    [model.orders.label, model.orders.note].filter(Boolean).join('. '),
                    at(place.van.x, place.van.y, MARKET.width, VAN.height),
                    onOpenOrders,
                )}
            {isGuest && (
                <p className="absolute text-sm" style={at(place.note.x, place.note.y, place.note.width)}>
                    {t('guest')}
                </p>
            )}
            <div className="absolute flex justify-end" style={at(place.amount.x, place.amount.y, place.amount.width)}>
                <AmountSwitch amount={amount} onChange={setAmount} />
            </div>
            <div
                // The truck and its boxes are under the empty part of it.
                className="pointer-events-none absolute *:*:pointer-events-auto"
                style={at(place.truckButtons.x, place.truckButtons.y, place.truckButtons.width)}
            >
                <TruckPanel
                    isAround={place.isTall}
                    {...sideOf('truck')}
                    onChange={(load) => setChosen({ ...loads, truck: load })}
                    onChoose={() => setPanel('truck')}
                />
            </div>
            <div
                className="absolute phone:text-sm"
                style={at(place.marketButtons.x, place.marketButtons.y, place.marketButtons.width)}
            >
                <div className="flex gap-2 max-sm:flex-col max-sm:gap-1.5">
                    <div className="grow">
                        <SellButton
                            via="black_market"
                            {...sideOf('market')}
                            onSold={() => {
                                scene.current?.showPayment();
                                setChosen({ ...loads, market: EMPTY_LOAD });
                            }}
                        />
                    </div>
                    <Button className="self-start py-2 max-sm:self-stretch max-sm:px-2" aria-haspopup="dialog" onClick={() => setPanel('market')}>
                        {t('byHand')}
                    </Button>
                </div>
            </div>
            {panel === 'safe' && (
                <SafeDialog
                    snapshot={{ ...snapshot, factory: takeOut(stock.truck, truck) }}
                    canLoad={isHere}
                    onLook={(eventId) => {
                        close();
                        onOpenBox(eventId);
                    }}
                    onMove={(eventId, to) => {
                        setChosen({ ...loads, [to]: setSafeItem(loads[to], eventId, true, places[to]) });
                        close();
                    }}
                    onHung={() => {
                        close();
                        onOpenMuseum();
                    }}
                    onClose={close}
                />
            )}
            {panel === 'upgrades' && <UpgradesDialog onClose={close} />}
            {(panel === 'market' || (panel === 'truck' && isHere)) && (
                <SaleDialog
                    via={panel === 'truck' ? 'truck' : 'black_market'}
                    {...sideOf(panel)}
                    places={places[panel]}
                    onChange={(load) => setChosen({ ...loads, [panel]: load })}
                    onClose={close}
                />
            )}
        </>
    );
};

/** The warehouse to the right of the factory. */
/** The top of the picture is under the bar. Where the bar is thinner than that, the picture moves up and has to be longer. */
const UNDER_BAR = 24;

export const WarehouseScene = (props: Props) => {
    const t = useTranslations('warehouse');
    const snapshot = useFactory();
    const { viewport } = props;
    // A phone scrolls the whole picture with everything on it.
    const longer = useMemo(() => {
        const height = viewport.height + UNDER_BAR;
        return { ...viewport, height: viewport.phone ? Math.max(height, warehouseLayout(viewport).height) : height };
    }, [viewport]);
    const [isBuilt, setIsBuilt] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setIsBuilt(true), BUILD_AFTER_MS);
        return () => clearTimeout(timer);
    }, []);
    if (!props.isPaused && !isBuilt) setIsBuilt(true);
    return (
        <section
            inert={props.isAway}
            aria-label={t('region')}
            className={`absolute inset-x-0 top-[calc(var(--spacing-hud)-var(--u)*24)] bottom-0 bg-hud ${viewport.phone ? 'touch-pan-y overflow-x-hidden overflow-y-auto overscroll-none' : 'overflow-hidden'}`}
        >
            {isBuilt && snapshot && (
                <div className="relative h-full" style={viewport.phone ? { height: longer.height * longer.unit } : undefined}>
                    <Content {...props} viewport={longer} snapshot={snapshot} />
                </div>
            )}
        </section>
    );
};
