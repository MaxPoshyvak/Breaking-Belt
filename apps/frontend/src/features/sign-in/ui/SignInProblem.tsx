'use client';

import { useTranslations } from 'next-intl';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Plate } from '@/shared/ui/Plate';
import { signInErrorIn } from '../model/sign-in-error';

const never = () => () => undefined;

/** Why the last sign-in did not happen. The code comes in the address. */
export const SignInProblem = ({ className }: { className: string }) => {
    const t = useTranslations('hud');
    const [isRead, setIsRead] = useState(false);
    const search = useSyncExternalStore(never, () => window.location.search, () => '');
    const code = isRead ? null : signInErrorIn(search);
    if (!code) return null;
    return (
        <Plate className={className}>
            <ErrorText code={code} />
            <Button
                className="shrink-0"
                onClick={() => {
                    window.history.replaceState(null, '', window.location.pathname);
                    setIsRead(true);
                }}
            >
                {t('gotIt')}
            </Button>
        </Plate>
    );
};
