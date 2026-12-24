import { useCallback } from 'react';
import { UPGRADE_PICTURE } from '@/entities/factory';
import { PixelPicture } from '@/shared/ui/PixelPicture';
import { drawUpgradePicture, type UpgradeKind } from '../lib/upgrade-picture';

/** What gets better, drawn from the same pieces as in the factory. */
export const UpgradePicture = ({ kind }: { kind: UpgradeKind }) => (
    <PixelPicture draw={useCallback(() => drawUpgradePicture(kind), [kind])} {...UPGRADE_PICTURE} />
);
