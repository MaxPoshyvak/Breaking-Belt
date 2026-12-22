'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { UpgradeRow } from '@/features/buy-upgrade';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';

export const UpgradesDialog = ({ onClose }: { onClose: () => void }) => {
    const t = useTranslations('warehouse');
    const titleId = useId();
    return (
        <Dialog modal titleId={titleId} onClose={onClose} className="m-auto w-112 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {t('upgrades')}
            </h2>
            <UpgradeRow upgrade={{ kind: 'warehouse' }} />
            <UpgradeRow upgrade={{ kind: 'truck' }} />
            <Button className="mt-2 self-end" onClick={onClose}>
                {t('sale.cancel')}
            </Button>
        </Dialog>
    );
};
