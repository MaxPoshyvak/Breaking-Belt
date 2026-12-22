'use client';

import { lineStop } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFactory } from '@/entities/factory';
import { UpgradeRow } from '@/features/buy-upgrade';
import { FilterForm } from '@/features/set-filter';
import { Dialog } from '@/shared/ui/Dialog';

/** Everything about one line: its arm and what the arm takes. */
export const LineDialog = ({ position, onClose }: { position: number; onClose: () => void }) => {
    const t = useTranslations('line');
    const titleId = useId();
    const factory = useFactory()?.factory;
    const line = factory?.lines.find((one) => one.position === position);
    if (!line) return null;
    const stop = factory && lineStop(factory, line);
    return (
        <Dialog modal titleId={titleId} title={t('title', { position })} onClose={onClose} className="m-auto w-128 max-w-[calc(100vw-2rem)]">
            {stop && <p className="bg-steel-shade p-3 text-money">{t(stop)}</p>}
            <UpgradeRow upgrade={{ kind: 'arm', line: position }} />
            <UpgradeRow upgrade={{ kind: 'filter', line: position }} />
            <FilterForm line={line} />
            <UpgradeRow upgrade={{ kind: 'lineBelt' }} />
        </Dialog>
    );
};
