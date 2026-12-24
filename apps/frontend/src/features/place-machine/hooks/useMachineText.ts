'use client';

import { COMBINER, PACKER, scanCooldownMs, SCANNER } from '@my-app/engine';
import { PRODUCT_TYPES, type MachineKind } from '@my-app/types';
import { useTranslations } from 'next-intl';

/** What a machine does: in a word or a number, and in full. */
export const useMachineText = () => {
    const t = useTranslations('machine');
    /** `scanLevel`: the speed of this one scanner. */
    const textOf = (kind: MachineKind, scanLevel = 1): string => {
        switch (kind) {
            case 'combiner':
                return t('combinerText', { max: COMBINER.costs.length });
            case 'packer':
                return t('packerText', { boxes: PACKER.boxes, percent: PACKER.pricePercent });
            case 'scanner':
                return t('scannerText', { percent: SCANNER.pricePercent, seconds: scanCooldownMs(scanLevel) / 1000 });
            case 'notifier':
                return t('notifierText');
        }
    };
    const effectOf = (kind: MachineKind): string => {
        switch (kind) {
            case 'combiner':
                return t('effect.combiner', { count: PRODUCT_TYPES.length });
            case 'packer':
                return t('effect.price', { times: PACKER.pricePercent / 100 });
            case 'scanner':
                return t('effect.price', { times: SCANNER.pricePercent / 100 });
            case 'notifier':
                return t('effect.notifier');
        }
    };
    return { textOf, effectOf };
};
