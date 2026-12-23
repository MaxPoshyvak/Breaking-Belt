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
import type { Viewport } from '@/shared/lib/pixi/viewport';
import { seasonAt } from '@/shared/lib/season';
import { Button } from '@/shared/ui/Button';
import type { BoxRef, Thing, WarehouseScene as Scene, Zone } from '../lib/createWarehouseScene';
import { MARKET, marketY, NOTE_Y, SAFE, SALES_X, STAND, TRUCK_BUTTONS_Y, VAN, vanY, WORKBENCH, YARD_WIDTH } from '../lib/layout';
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

/** A shorter move of the mouse is a click. In CSS pixels. */
const DRAG_PX = 6;
/** The scene is built this long after the factory, so it is ready before the player looks at it. */
const BUILD_AFTER_MS = 1_500;

const at = (left: number, top: number, width: number, height?: number): CSSProperties => ({
    left: `calc(var(--u) * ${left})`,
    top: `calc(var(--u) * ${top})`,
    width: `calc(var(--u) * ${width})`,
    height: height && `calc(var(--u) * ${height})`,
});

type Panel = 'safe' | 'upgrades' | 'truck' | 'market';

const Content = ({ timeline, viewport, labelFont, isPaused, onOpenBox, onOpenOrders, onOpenMuseum, snapshot }: Props & { snapshot: FactorySnapshot }) => {
    const { factory } = snapshot;
    const isGuest = useMe(snapshot.isSaved)?.isGuest;
    const store = useFactoryStore();
    const t = useTranslations('warehouse');
    const host = useRef<HTMLDivElement>(null);
    const scene = useRef<Scene | null>(null);
    const press = useRef<{ box: BoxRef; x: number; y: number; isDrag: boolean } | null>(null);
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
    const model = useWarehouseModel(factory, truck, market, useDeliveredCount(), onWall);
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
    }, []);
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

    const pointOf = (event: PointerEvent<HTMLDivElement>) => ({
        x: event.clientX,
        // The picture starts lower when the bar at the top is taller than usual.
        y: event.clientY - event.currentTarget.getBoundingClientRect().top,
    });
    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        const { x, y } = pointOf(event);
        const box = event.button === 0 && scene.current?.boxAt(x, y);
        if (!box) return;
        press.current = { box, x, y, isDrag: false };
        event.currentTarget.setPointerCapture(event.pointerId);
        // A box moves with the finger, not the whole screen.
        event.stopPropagation();
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const { x, y } = pointOf(event);
        const held = press.current;
        if (!held) {
            scene.current?.setPointer({ x, y });
            const isActive = scene.current?.boxAt(x, y);
            event.currentTarget.style.cursor = isActive ? 'grab' : '';
            return;
        }
        held.isDrag ||= Math.hypot(x - held.x, y - held.y) > DRAG_PX;
        if (held.isDrag) scene.current?.setDrag({ box: held.box, count: countOf(held.box), x, y });
    };
    const release = () => {
        const held = press.current;
        press.current = null;
        scene.current?.setDrag(null);
        return held;
    };
    const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
        const held = release();
        if (!held) return;
        const { x, y } = pointOf(event);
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
    const around = ({ x, y, width, height }: typeof SAFE) => at(x - 4, y, width + 8, height + 18);
    const close = () => setPanel(null);
    const sideOf = (zone: Zone) => ({ snapshot: { ...snapshot, factory: stock[zone] }, load: loads[zone] });
    return (
        <>
            <div
                ref={host}
                aria-hidden
                className="absolute inset-0 touch-none overflow-hidden"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={release}
                onPointerLeave={() => scene.current?.setPointer(null)}
            />
            {thing('safe', model.safe.label, around(SAFE), () => setPanel('safe'))}
            {thing('upgrades', model.upgradesLabel, around(WORKBENCH), () => setPanel('upgrades'))}
            {thing('museum', model.museum.label, around(STAND), onOpenMuseum)}
            {model.orders &&
                thing(
                    'orders',
                    [model.orders.label, model.orders.note].filter(Boolean).join('. '),
                    at(VAN.x, vanY(viewport.unit), MARKET.width, VAN.height),
                    onOpenOrders,
                )}
            {isGuest && (
                <p className="absolute text-sm" style={at(8, NOTE_Y, YARD_WIDTH - 16)}>
                    {t('guest')}
                </p>
            )}
            <div className="absolute flex justify-end" style={at(8, 214, YARD_WIDTH - 16)}>
                <AmountSwitch amount={amount} onChange={setAmount} />
            </div>
            <div className="absolute min-w-80" style={at(SALES_X, TRUCK_BUTTONS_Y, MARKET.width)}>
                <TruckPanel
                    {...sideOf('truck')}
                    onChange={(load) => setChosen({ ...loads, truck: load })}
                    onChoose={() => setPanel('truck')}
                />
            </div>
            <div
                className="absolute min-w-80"
                style={at(SALES_X, marketY(viewport.unit) + MARKET.height + 5, MARKET.width)}
            >
                <div className="flex gap-2">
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
                    <Button className="self-start py-2" aria-haspopup="dialog" onClick={() => setPanel('market')}>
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
    const longer = useMemo(() => ({ ...viewport, height: viewport.height + UNDER_BAR }), [viewport]);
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
            className="absolute inset-x-0 top-[calc(var(--spacing-hud)-var(--u)*24)] bottom-0 overflow-hidden bg-hud"
        >
            {isBuilt && snapshot && <Content {...props} viewport={longer} snapshot={snapshot} />}
        </section>
    );
};
