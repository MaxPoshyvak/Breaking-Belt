'use client';

import type { SignInProvider } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/Button';

interface Props {
    provider: SignInProvider;
    isPending: boolean;
    onSignIn: (provider: SignInProvider) => void;
}

const COLORS: Record<SignInProvider, string> = {
    google: 'bg-google hover:bg-google-light',
    github: 'bg-github hover:bg-github-light',
    telegram: 'bg-telegram hover:bg-telegram-light',
};

export const SignInButton = ({ provider, isPending, onSignIn }: Props) => {
    const t = useTranslations('signIn');
    return (
        <Button icon={provider} className={`w-full py-2.5 ${COLORS[provider]}`} disabled={isPending} onClick={() => onSignIn(provider)}>
            {t(`with.${provider}`)}
        </Button>
    );
};
