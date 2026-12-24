'use client';

import type { Goods } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { GoodsIcon, goodsKey } from '@/entities/belt-event';
import { useGoodsName, type FactorySnapshot } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { countIn, setCount, setSafeItem, type Load } from '../model/load';

interface Props {
    snapshot: FactorySnapshot;
    load: Load;
    /** How many places there are for the chosen boxes. */
    places: number;
    onChange: (load: Load) => void;
}

interface Row {
    key: string;
    goods: Goods;
    name: string;
    has: number;
    chosen: number;
    set: (count: number) => Load;
}

/** Everything in stock with a counter for each kind. The way to load without dragging. */
export const LoadPicker = ({ snapshot: { factory, safeDetails }, load, places, onChange }: Props) => {
    const t = useTranslations('warehouse.sale');
    const nameOf = useGoodsName();

    const rows: Row[] = [
        ...factory.safe.map(({ eventId, type }) => ({
            key: `safe ${eventId}`,
            goods: { type, scanned: false, packed: false },
            name: safeDetails.find((item) => item.eventId === eventId)?.title ?? nameOf({ type }),
            has: 1,
            chosen: load.safeEventIds.includes(eventId) ? 1 : 0,
            set: (count: number) => setSafeItem(load, eventId, count > 0, places),
        })),
        ...factory.stacks.map((stack) => ({
            key: goodsKey(stack),
            goods: stack,
            name: nameOf(stack),
            has: stack.count,
            chosen: countIn(load.stacks, stack),
            set: (count: number) => setCount(load, factory, stack, count, places),
        })),
    ];
    if (rows.length === 0) return <p>{t('empty')}</p>;

    return (
        <ul className="flex max-h-[50vh] flex-col gap-1.5 overflow-y-auto pr-2 phone:max-h-none phone:shrink-0 phone:pr-0">
            {rows.map(({ key, goods, name, has, chosen, set }) => (
                <li key={key} className="flex items-center justify-between gap-4 bg-steel-shade px-3 py-1.5 max-sm:flex-wrap max-sm:gap-x-3 max-sm:gap-y-1.5">
                    <span className="flex w-10.5 shrink-0 justify-center">
                        <GoodsIcon {...goods} />
                    </span>
                    <p className="min-w-0 grow max-sm:w-[calc(100%-4rem)]">
                        <span className="block truncate">{name}</span>
                        <span className="text-sm text-rivet">{t('has', { count: has })}</span>
                    </p>
                    <div className="flex shrink-0 items-center gap-1 max-sm:ml-auto">
                        <Button aria-label={t('less', { name })} disabled={chosen === 0} onClick={() => onChange(set(chosen - 1))}>
                            −
                        </Button>
                        <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={has}
                            aria-label={t('count', { name })}
                            value={chosen}
                            onChange={(event) => onChange(set(Math.floor(event.target.valueAsNumber || 0)))}
                            className="w-14 appearance-none bg-steel [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none py-1.5 text-center text-money"
                        />
                        <Button aria-label={t('more', { name })} disabled={chosen === has} onClick={() => onChange(set(chosen + 1))}>
                            +
                        </Button>
                        <Button disabled={chosen === has} onClick={() => onChange(set(has))}>
                            {t('all')}
                        </Button>
                    </div>
                </li>
            ))}
        </ul>
    );
};
