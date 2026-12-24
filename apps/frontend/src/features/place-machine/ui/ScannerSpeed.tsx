'use client';

import { SCANNER, scanCooldownMs, upgradeCost } from '@my-app/engine';
import type { FactoryMachine } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { UPGRADE_PICTURE, UpgradeCard } from '@/entities/factory';
import { PixelPicture } from '@/shared/ui/PixelPicture';
import { drawSpeedPicture } from '../lib/upgrade-pictures';
import type { MachineProps } from '../model/dialog-props';

type Props = Pick<MachineProps, 'factory' | 'actions'> & { scanner: Extract<FactoryMachine, { kind: 'scanner' }> };

/** How long this one scanner rests, and the button that makes it faster. */
export const ScannerSpeed = ({ scanner, factory, actions }: Props) => {
    const t = useTranslations('machine');
    const tUpgrade = useTranslations('upgrade');
    const upgrade = { kind: 'scannerSpeed', line: scanner.line, slot: scanner.slot } as const;
    const valueAt = (level: number) => t('speedValue', { seconds: scanCooldownMs(level) / 1000 });
    return (
        <UpgradeCard
            picture={<PixelPicture draw={drawSpeedPicture} {...UPGRADE_PICTURE} />}
            name={t('speed')}
            level={scanner.speedLevel}
            max={SCANNER.perMinute.length}
            value={valueAt(scanner.speedLevel)}
            next={tUpgrade('next', { value: valueAt(scanner.speedLevel + 1) })}
            cost={upgradeCost(factory, upgrade)}
            isPending={actions.isPending}
            onBuy={() => actions.upgrade(upgrade)}
        />
    );
};
