'use client';

import type { Goods } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useGoodsName } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';

interface Props {
    type: Goods['type'];
    scanned?: boolean;
    canAdd: boolean;
    canTake: boolean;
    onAdd: () => void;
    onTake: () => void;
}

/** The two ways between a rack of a machine and the warehouse. The same in every machine that holds goods. */
export const StoreActions = ({ type, scanned = false, canAdd, canTake, onAdd, onTake }: Props) => {
    const t = useTranslations('machine');
    const name = useGoodsName()({ type, scanned });
    return (
        <div className="flex w-full flex-wrap gap-2">
            <Button className="grow px-2 py-1 text-sm" aria-label={t('feedOf', { name })} disabled={!canAdd} onClick={onAdd}>
                {t('feed')}
            </Button>
            <Button className="grow px-2 py-1 text-sm" aria-label={t('emptyShelfOf', { name })} disabled={!canTake} onClick={onTake}>
                {t('emptyShelf')}
            </Button>
        </div>
    );
};
