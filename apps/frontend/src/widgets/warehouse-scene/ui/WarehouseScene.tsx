'use client';

import { isTruckHere, truckSlots } from '@my-app/engine';
import type { SaleVia } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { BeltTimeline } from '@/entities/belt-event';
import { useFactory, useFactoryStore, type FactorySnapshot } from '@/entities/factory';
import { UpgradeRow } from '@/features/buy-upgrade';
import { countIn, EMPTY_LOAD, keepInStock, setCount, setSafeItem, type Load } from '@/features/sell-boxes';
import type { Viewport } from '@/shared/lib/pixi/viewport';
import { Plate } from '@/shared/ui/Plate';
import type { BoxRef, WarehouseScene as Scene } from '../lib/createWarehouseScene';
import { MARKET, safeBox, SAFE, SHELF_PLACES, YARD_WIDTH } from '../lib/layout';
import { SaleDialog } from './SaleDialog';
import { TruckPanel } from './TruckPanel';
import { useWarehouseModel } from './useWarehouseModel';

interface Props {
    timeline: BeltTimeline;
    viewport: Viewport;
    /** Font of the signs inside the scene. */
    labelFont: string;
    isOpen: boolean;
    onOpenBox: (eventId: number) => void;
}

/** A shorter move of the mouse is a click. In CSS pixels. */
const DRAG_PX = 6;
const SLIDE_MS = 400;
/** With smaller art pixels the text does not fit into the picture, so it moves next to it. */
const ROOMY_UNIT = 1.75;

const at = (left: number, top: number, width: number, height?: number): CSSProperties => ({
    left: `calc(var(--u) * ${left})`,
    top: `calc(var(--u) * ${top})`,
    width: `calc(var(--u) * ${width})`,
    height: height && `calc(var(--u) * ${height})`,
});

const Content = ({ timeline, viewport, labelFont, isOpen, onOpenBox, snapshot }: Props & { snapshot: FactorySnapshot }) => {
    const { factory } = snapshot;
    const store = useFactoryStore();
    const t = useTranslations('warehouse');
    const tType = useTranslations('eventType');
    const host = useRef<HTMLDivElement>(null);
    const scene = useRef<Scene | null>(null);
    const press = useRef<{ box: BoxRef; x: number; y: number; isDrag: boolean } | null>(null);
    const [chosen, setChosen] = useState(EMPTY_LOAD);
    const [market, setMarket] = useState(EMPTY_LOAD);
    const [sale, setSale] = useState<SaleVia | null>(null);

    // Boxes may be gone after a sale in another tab, or with the button on the other screen.
    const load = keepInStock(chosen, factory);
    const places = truckSlots(factory);
    const model = useWarehouseModel(factory, load);
    const modelKey = JSON.stringify(model);

    const create = useEffectEvent(async (element: HTMLDivElement) => {
        const [{ createWarehouseScene }] = await Promise.all([
            import('../lib/createWarehouseScene'),
            document.fonts.load(`8px ${labelFont}`, 'AaҐґЇї').catch(() => []),
        ]);
        return createWarehouseScene({
            host: element,
            now: () => timeline.now(Date.now()),
            arrivals: () =>
                [...store.catches.values()]
                    .filter(({ to }) => to === 'warehouse' || to === 'pack')
                    .map(({ type, at, to }) => ({ type, at, packed: to === 'pack' })),
            viewport,
            model,
            labelFont,
            calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        });
    });
    const syncScene = useEffectEvent((created: Scene) => {
        created.resize(viewport);
        created.setModel(model);
        created.setPaused(!isOpen);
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
        if (isOpen) return scene.current?.setPaused(false);
        const timer = setTimeout(() => scene.current?.setPaused(true), SLIDE_MS);
        return () => clearTimeout(timer);
    }, [isOpen]);

    const openMarket = (load: Load = EMPTY_LOAD) => {
        setMarket(load);
        setSale('black_market');
    };

    /** A click moves one box. */
    const onBoxClick = (box: BoxRef) => {
        if ('packed' in box) {
            const count = countIn(load.stacks, box) + (box.from === 'shelf' ? 1 : -1);
            setChosen(setCount(load, factory, box, count, places));
        } else if (box.from === 'safe') onOpenBox(box.eventId);
        else setChosen(setSafeItem(load, box.eventId, false, places));
    };

    /** Dragging moves everything of this kind that fits. */
    const onBoxDrop = (box: BoxRef, zone: ReturnType<Scene['zoneAt']>) => {
        const isFromTruck = box.from === 'truck' || box.from === 'truckSafe';
        if (zone === 'market') {
            openMarket(
                'eventId' in box
                    ? setSafeItem(EMPTY_LOAD, box.eventId, true, Infinity)
                    : setCount(EMPTY_LOAD, factory, box, Infinity, Infinity),
            );
        } else if (isFromTruck !== (zone === 'truck')) {
            const isLoading = zone === 'truck';
            setChosen(
                'eventId' in box
                    ? setSafeItem(load, box.eventId, isLoading, places)
                    : setCount(load, factory, box, isLoading ? Infinity : 0, places),
            );
        }
    };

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
        if (held.isDrag) scene.current?.setDrag({ box: held.box, x, y });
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
        if (held.isDrag) onBoxDrop(held.box, scene.current?.zoneAt(x, y) ?? null);
        else onBoxClick(held.box);
    };

    const upgradePlace = SHELF_PLACES[2];
    const isRoomy = viewport.unit >= ROOMY_UNIT;
    const warehouseUpgrade = (
        <Plate className="px-3 py-2">
            <UpgradeRow upgrade={{ kind: 'warehouse' }} />
        </Plate>
    );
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
            {factory.safe.map(({ eventId, type }, index) => {
                if (load.safeEventIds.includes(eventId)) return null;
                const title = snapshot.safeDetails.find((item) => item.eventId === eventId)?.title ?? tType(type);
                const { x, y } = safeBox(index);
                // The mouse goes through to the picture, where the box can be dragged too.
                return (
                    <button
                        key={eventId}
                        type="button"
                        aria-label={t('openSafe', { title })}
                        className="pointer-events-none absolute"
                        style={at(SAFE.x + x - 14, SAFE.y + y - 14, 28, 28)}
                        onClick={() => onOpenBox(eventId)}
                    />
                );
            })}
            <button
                type="button"
                aria-label={`${t('market')}. ${t('sellHere')}`}
                aria-haspopup="dialog"
                className="absolute cursor-pointer hover:bg-money/10"
                style={at(MARKET.x, MARKET.y, MARKET.width, MARKET.height)}
                onClick={() => openMarket()}
            />
            {isRoomy && (
                <div className="absolute" style={at(upgradePlace.x, SAFE.y, SAFE.width)}>
                    {warehouseUpgrade}
                </div>
            )}
            <div className="absolute bottom-0 min-w-80 overflow-y-auto" style={at(YARD_WIDTH + 22, 150, 206)}>
                <TruckPanel snapshot={snapshot} load={load} onChange={setChosen} onChoose={() => setSale('truck')}>
                    {!isRoomy && warehouseUpgrade}
                </TruckPanel>
            </div>
            {sale && (
                <SaleDialog
                    key={sale}
                    via={sale}
                    snapshot={snapshot}
                    load={sale === 'truck' ? load : keepInStock(market, factory)}
                    places={sale === 'truck' ? places : Infinity}
                    canSell={sale === 'black_market' || isTruckHere(factory, factory.settledAt)}
                    onChange={sale === 'truck' ? setChosen : setMarket}
                    onSold={() => {
                        if (sale === 'truck') setChosen(EMPTY_LOAD);
                        setSale(null);
                    }}
                    onClose={() => setSale(null)}
                />
            )}
        </>
    );
};

/** The warehouse to the right of the factory. It is built when the player looks at it for the first time. */
export const WarehouseScene = (props: Props) => {
    const t = useTranslations('warehouse');
    const snapshot = useFactory();
    const [wasOpen, setWasOpen] = useState(false);
    if (props.isOpen && !wasOpen) setWasOpen(true);
    return (
        <section
            inert={!props.isOpen}
            aria-label={t('region')}
            className={`fixed inset-0 top-[calc(var(--spacing-hud)-var(--u)*24)] overflow-hidden transition-transform duration-400 ${props.isOpen ? '' : 'translate-x-full'}`}
        >
            {wasOpen && snapshot && <Content {...props} snapshot={snapshot} />}
        </section>
    );
};
