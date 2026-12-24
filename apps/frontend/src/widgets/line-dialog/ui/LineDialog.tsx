'use client';

import { lineStop } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFactory } from '@/entities/factory';
import { UpgradeRow } from '@/features/buy-upgrade';
import { FilterForm } from '@/features/set-filter';
import { Dialog } from '@/shared/ui/Dialog';
import { Note } from '@/shared/ui/Note';

/** Everything about one line: what its arm takes, and what can be made better. */
export const LineDialog = ({ position, onClose }: { position: number; onClose: () => void }) => {
    const t = useTranslations('line');
    const titleId = useId();
    const factory = useFactory()?.factory;
    const line = factory?.lines.find((one) => one.position === position);
    if (!line) return null;
    const stop = factory && lineStop(factory, line);
    return (
        <Dialog modal titleId={titleId} title={t('title', { position })} onClose={onClose} className="m-auto w-240 max-w-[calc(100vw-2rem)]">
            {stop && <Note kind="warning">{t(stop)}</Note>}
            <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_24rem]">
                <FilterForm line={line} />
                <div className="flex flex-col gap-3">
                    <UpgradeRow upgrade={{ kind: 'arm', line: position }} />
                    <UpgradeRow upgrade={{ kind: 'filter', line: position }} />
                    <UpgradeRow upgrade={{ kind: 'lineBelt' }} />
                </div>
            </div>
        </Dialog>
    );
};
