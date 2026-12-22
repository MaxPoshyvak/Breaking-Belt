'use client';

import { REPLACED_GUEST_KEEP_DAYS } from '@my-app/engine';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFactory } from '@/entities/factory';
import { useMe, useSignInProviders } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useSignIn } from '../hooks/useSignIn';
import { PrivacyLink } from './PrivacyLink';
import { SignInButton } from './SignInButton';

/** `save`: a guest saves the factory. `notifier`: a notifier needs Telegram to write to. */
export type SignInReason = 'save' | 'notifier';

interface Props {
    reason: SignInReason;
    onClose: () => void;
}

export const SignInDialog = ({ reason, onClose }: Props) => {
    const t = useTranslations('signIn');
    const titleId = useId();
    const isSaved = useFactory()?.isSaved ?? false;
    const isGuest = useMe(isSaved)?.isGuest ?? true;
    const providers = useSignInProviders().filter((provider) => reason === 'save' || provider === 'telegram');
    const { signIn, isPending, errorCode } = useSignIn();
    return (
        <Dialog modal framed titleId={titleId} onClose={onClose} className="m-auto w-112 max-w-[calc(100vw-2rem)]">
            <h2 id={titleId} className="text-2xl font-semibold">
                {t(`${reason}.title`)}
            </h2>
            <p>{t(`${reason}.text`)}</p>
            <div className="my-2 flex flex-col gap-2">
                {providers.map((provider) => (
                    <SignInButton key={provider} provider={provider} isPending={isPending} onSignIn={signIn} />
                ))}
            </div>
            <ErrorText code={errorCode} />
            {isGuest && (
                <p className="text-sm">
                    {t('existing')} {isSaved && t('existingGuest', { days: REPLACED_GUEST_KEEP_DAYS })}
                </p>
            )}
            <PrivacyLink />
            <Button className="mt-2 self-end" onClick={onClose}>
                {t(`${reason}.later`)}
            </Button>
        </Dialog>
    );
};
