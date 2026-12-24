'use client';

import { RARE_TYPES, sourceOf, typesOf } from '@my-app/engine';
import type { BoxSource, LineFilter } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { GOODS_TILE, GoodsIcon, GoodsTile } from '@/entities/belt-event';
import { Button } from '@/shared/ui/Button';
import { hasSource, pickSource, pickType, TYPE_LEVEL, typesFrom } from '../model/choice';

interface Props {
    source: BoxSource;
    filter: LineFilter;
    level: number;
    onChange: (filter: LineFilter) => void;
}

/** One source with a picture of everything that comes from it. Before the second level only the whole source can be chosen. */
export const SourceGroup = ({ source, filter, level, onChange }: Props) => {
    const t = useTranslations('filter');
    const tType = useTranslations('eventType');
    const types = typesFrom(source);
    const isOn = types.some((type) => typesOf(filter).includes(type));
    const canPickType = level >= TYPE_LEVEL;
    const rare = RARE_TYPES.filter((type) => sourceOf(type) === source).map((type) => (
        <span key={type} className={`${GOODS_TILE} font-normal ${isOn ? 'text-cream' : 'text-rivet'}`}>
            <GoodsIcon type={type} className={isOn ? '' : 'opacity-50'} />
            <span>{tType(type)}</span>
            <span className={isOn ? 'text-done' : ''}>{t('always')}</span>
        </span>
    ));

    if (!canPickType) {
        return (
            <Button aria-pressed={isOn} className="tile flex flex-col items-start gap-1 px-2 text-left" onClick={() => onChange(pickSource(filter, source, level))}>
                <span className="px-1 pt-1">{t(source)}</span>
                <span className="flex flex-wrap">
                    {types.map((type) => (
                        <span key={type} className={`${GOODS_TILE} font-normal text-cream`}>
                            <GoodsIcon type={type} />
                            {tType(type)}
                        </span>
                    ))}
                    {rare}
                </span>
            </Button>
        );
    }
    return (
        <div role="group" aria-label={t(source)} className="flex flex-col gap-2 border-u border-ink bg-steel p-2">
            <div className="flex min-h-8 items-center justify-between gap-2 pl-1">
                <span className="font-semibold">{t(source)}</span>
                {/* A source with one ordinary type has nothing to choose from. */}
                {types.length > 1 && (
                    <Button
                        aria-pressed={hasSource(filter, source)}
                        aria-label={t('wholeSource', { source: t(source) })}
                        className="tile px-3 py-1 text-sm"
                        onClick={() => onChange(pickSource(filter, source, level))}
                    >
                        {t('whole')}
                    </Button>
                )}
            </div>
            <div className="flex flex-wrap gap-1.5">
                {types.map((type) => (
                    <GoodsTile
                        key={type}
                        type={type}
                        name={tType(type)}
                        isOn={typesOf(filter).includes(type)}
                        onPick={() => onChange(pickType(filter, type, level))}
                    />
                ))}
                {rare}
            </div>
        </div>
    );
};
