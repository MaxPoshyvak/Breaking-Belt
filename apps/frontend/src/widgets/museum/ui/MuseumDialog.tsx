'use client';

import { hasSafePlace } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFactory, useMuseum } from '@/entities/factory';
import { useMe } from '@/entities/user';
import { useHangBox } from '@/features/hang-box';
import { ShareMuseum } from '@/features/share-museum';
import { errorCodeOf } from '@/shared/api/apiClient';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Wall } from './Wall';

interface Props {
    onSignIn: () => void;
    onClose: () => void;
}

/** The museum of the player: rare boxes that were not sold. */
export const MuseumDialog = ({ onSignIn, onClose }: Props) => {
    const t = useTranslations('museum');
    const titleId = useId();
    const snapshot = useFactory();
    const isSaved = snapshot?.isSaved ?? false;
    const { data: museum, error } = useMuseum(isSaved);
    const me = useMe(isSaved);
    const { takeDown, isPending, errorCode } = useHangBox();
    if (!snapshot) return null;
    const pictures = museum?.pictures ?? [];
    const isEmpty = pictures.length === 0;
    const canTakeDown = hasSafePlace(snapshot.factory);
    return (
        <Dialog modal titleId={titleId} title={t('title')} onClose={onClose} className="m-auto w-200 max-w-[calc(100vw-2rem)]">
            {isSaved && !museum ? !error && <p>{t('loading')}</p> : <p>{t(isEmpty ? 'empty' : 'text')}</p>}
            {error && <ErrorText code={errorCodeOf(error)} />}
            {!isEmpty && (
                <Wall
                    pictures={pictures}
                    action={({ eventId }) => (
                        <Button className="mt-1" disabled={!canTakeDown || isPending} onClick={() => takeDown(eventId)}>
                            {t('takeDown')}
                        </Button>
                    )}
                />
            )}
            {!isEmpty && !canTakeDown && <p>{t('safeFull')}</p>}
            <ErrorText code={errorCode} />
            {me && museum && (!isEmpty || museum.key !== null) && (
                <ShareMuseum museumKey={museum.key} isGuest={me.isGuest} onSignIn={onSignIn} />
            )}
        </Dialog>
    );
};
