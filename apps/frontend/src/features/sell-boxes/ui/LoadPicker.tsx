'use client';

import { PACKER } from '@my-app/engine';
import type { FactoryState } from '@my-app/types';
import { useTranslations } from 'next-intl';
import type { FactorySnapshot } from '@/entities/factory';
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
    name: string;
    has: number;
    chosen: number;
    set: (count: number) => Load;
}

/** Everything in stock with a counter for each kind. The way to load without dragging. */
export const LoadPicker = ({ snapshot: { factory, safeDetails }, load, places, onChange }: Props) => {
    const t = useTranslations('warehouse.sale');
    const tType = useTranslations('eventType');
    const nameOf = ({ type, packed }: FactoryState['stacks'][number]) =>
        packed ? t('pack', { type: tType(type), boxes: PACKER.boxes }) : tType(type);

    const rows: Row[] = [
        ...factory.safe.map(({ eventId, type }) => ({
            key: `safe ${eventId}`,
            name: safeDetails.find((item) => item.eventId === eventId)?.title ?? tType(type),
            has: 1,
            chosen: load.safeEventIds.includes(eventId) ? 1 : 0,
            set: (count: number) => setSafeItem(load, eventId, count > 0, places),
        })),
        ...factory.stacks.map((stack) => ({
            key: `${stack.type} ${stack.packed}`,
            name: nameOf(stack),
            has: stack.count,
            chosen: countIn(load.stacks, stack),
            set: (count: number) => setCount(load, factory, stack, count, places),
        })),
    ];
    if (rows.length === 0) return <p>{t('empty')}</p>;

    return (
        <ul className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto pr-2">
            {rows.map(({ key, name, has, chosen, set }) => (
                <li key={key} className="flex items-center justify-between gap-4">
                    <p className="min-w-0">
                        <span className="block truncate">{name}</span>
                        <span className="text-sm text-rivet">{t('has', { count: has })}</span>
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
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
                            className="w-14 appearance-none bg-steel-shade [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none py-1.5 text-center text-money"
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
