'use client';

import { isProduct, recipeOf } from '@my-app/engine';
import type { GoodsType, ProductType } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { GoodsIcon } from '@/entities/belt-event';
import { useGoodsName } from '@/entities/factory';

const STEP = 'z-10 flex flex-col items-center justify-center border-2 border-ink bg-[#8d4431] text-white';

/** Shows how two combiners stand for a product that is made of another product. Null for a simple recipe. */
export const TwoStepPlan = ({ product }: { product: ProductType }) => {
    const t = useTranslations('combiner');
    const nameOf = useGoodsName();
    const { parts } = recipeOf(product);
    const first = parts.map(({ type }) => type).find(isProduct);
    const extra = parts.find(({ type }) => !isProduct(type))?.type;
    if (!first || !extra) return null;
    const caught: GoodsType[] = [...recipeOf(first).parts.map(({ type }) => type), extra];
    return (
        <div className="flex flex-col gap-3 bg-steel-shade p-3">
            <p>{t('twoSteps', { first: nameOf({ type: first }), extra: nameOf({ type: extra }), product: nameOf({ type: product }) })}</p>
            <div aria-hidden className="grid grid-cols-[minmax(0,10rem)_1fr_4.5rem_1fr_4.5rem_1fr] grid-rows-3 gap-y-2 text-sm">
                {caught.map((type, index) => (
                    <div key={type} className="col-span-full grid grid-cols-subgrid items-center" style={{ gridRow: index + 1 }}>
                        <span className="flex items-center gap-2 pr-3">
                            {index + 1}. <GoodsIcon type={type} /> <span className="leading-tight">{nameOf({ type })}</span>
                        </span>
                        <span className="col-span-5 h-3 border-y-2 border-[#969286] bg-[#383737]" />
                    </div>
                ))}
                <span className={STEP} style={{ gridColumn: 3, gridRow: '1 / 3' }}>
                    1 <GoodsIcon type={first} />
                </span>
                <span className={STEP} style={{ gridColumn: 5, gridRow: '2 / 4' }}>
                    2 <GoodsIcon type={product} />
                </span>
            </div>
        </div>
    );
};
