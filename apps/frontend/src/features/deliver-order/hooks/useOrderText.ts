'use client';

import type { Order } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import { useGoodsName } from '@/entities/factory';

/** What an order asks for, in one line. */
export const useOrderText = () => {
    const t = useTranslations('orders');
    const format = useFormatter();
    const nameOf = useGoodsName();
    return ({ items }: Order): string => format.list(items.map((item) => t('item', { count: item.count, name: nameOf(item) })));
};
