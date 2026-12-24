'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { UpgradeRow } from '@/features/buy-upgrade';
import { Dialog } from '@/shared/ui/Dialog';

export const UpgradesDialog = ({ onClose }: { onClose: () => void }) => {
    const t = useTranslations('warehouse');
    const titleId = useId();
    return (
        <Dialog modal titleId={titleId} title={t('upgrades')} onClose={onClose} className="m-auto w-120 max-w-[calc(100vw-2rem)]">
            <UpgradeRow upgrade={{ kind: 'warehouse' }} />
            <UpgradeRow upgrade={{ kind: 'truck' }} />
        </Dialog>
    );
};
