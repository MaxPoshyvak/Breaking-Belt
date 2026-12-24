'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useLeave } from '../hooks/useLeave';

/** Sign out on every device, or delete everything after one more question. */
export const LeaveButtons = () => {
    const t = useTranslations('account');
    const [isAsking, setIsAsking] = useState(false);
    const { leave, isPending, errorCode } = useLeave();
    return (
        <>
            {isAsking ? (
                <div role="alert" className="flex flex-col gap-3">
                    <p>{t('removeText')}</p>
                    <div className="flex flex-wrap gap-2">
                        <Button autoFocus disabled={isPending} onClick={() => setIsAsking(false)}>
                            {t('keep')}
                        </Button>
                        <Button className="text-alarm" disabled={isPending} onClick={() => leave('remove')}>
                            {t('removeSure')}
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="flex flex-wrap gap-2">
                    <Button icon="leave" disabled={isPending} onClick={() => leave('signOut')}>
                        {t('signOut')}
                    </Button>
                    <Button icon="remove" className="text-alarm" disabled={isPending} onClick={() => setIsAsking(true)}>
                        {t('remove')}
                    </Button>
                </div>
            )}
            <ErrorText code={errorCode} />
        </>
    );
};
