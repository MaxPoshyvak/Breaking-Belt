'use client';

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
    const line = useFactory()?.factory.lines.find((one) => one.position === position);
    if (!line) return null;
    return (
        <Dialog modal titleId={titleId} title={t('title', { position })} onClose={onClose} className="m-auto w-128 max-w-[calc(100vw-2rem)]">
            <UpgradeRow upgrade={{ kind: 'arm', line: position }} />
            <UpgradeRow upgrade={{ kind: 'filter', line: position }} />
            <FilterForm line={line} />
            <UpgradeRow upgrade={{ kind: 'lineBelt' }} />
        </Dialog>
    );
};
