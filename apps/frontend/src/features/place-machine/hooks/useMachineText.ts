'use client';

import { COMBINER, PACKER, scanCooldownMs, SCANNER } from '@my-app/engine';
import type { MachineKind } from '@my-app/types';
import { useTranslations } from 'next-intl';

/** What a machine does, in the same words before and after it is bought. */
export const useMachineText = () => {
    const t = useTranslations('machine');
    return (kind: MachineKind): string => {
        switch (kind) {
            case 'combiner':
                return t('combinerText', { max: COMBINER.costs.length });
            case 'packer':
                return t('packerText', { boxes: PACKER.boxes, percent: PACKER.pricePercent });
            case 'scanner':
                return t('scannerText', { percent: SCANNER.pricePercent, seconds: scanCooldownMs / 1000 });
            case 'notifier':
                return t('notifierText');
        }
    };
};
