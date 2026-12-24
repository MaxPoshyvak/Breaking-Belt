'use client';

import type { GoodsType } from '@my-app/types';
import type { ReactNode } from 'react';
import { Button } from '@/shared/ui/Button';
import { GoodsIcon } from './GoodsIcon';

/** The place of one tile, also for a picture that can not be pressed. */
export const GOODS_TILE = 'flex w-24 flex-col items-center gap-1 px-1 py-2 text-center text-sm leading-tight';

interface Props {
    type: GoodsType;
    name: ReactNode;
    isOn: boolean;
    onPick: () => void;
}

/** One kind of goods to choose: its picture and its name. The chosen one has a yellow frame. */
export const GoodsTile = ({ type, name, isOn, onPick }: Props) => (
    <Button aria-pressed={isOn} className={`tile ${GOODS_TILE}`} onClick={onPick}>
        <GoodsIcon type={type} />
        {name}
    </Button>
);
