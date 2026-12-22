'use client';

import { isProduct, PACKER, type Goods } from '@my-app/engine';
import { useTranslations } from 'next-intl';

/** Full name of anything that can lie in the warehouse. */
export const useGoodsName = () => {
    const t = useTranslations('goods');
    const tType = useTranslations('eventType');
    const tProduct = useTranslations('product');
    return ({ type, scanned = false, packed = false }: Pick<Goods, 'type'> & Partial<Goods>): string => {
        const name = isProduct(type) ? tProduct(type) : tType(type);
        const one = scanned ? t('scanned', { name }) : name;
        return packed ? t('pack', { name: one, boxes: PACKER.boxes }) : one;
    };
};
