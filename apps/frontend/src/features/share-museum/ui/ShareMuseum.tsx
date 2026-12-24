'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { getPathname } from '@/shared/i18n/navigation';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useShareMuseum } from '../hooks/useShareMuseum';

interface Props {
    /** The address of the public page. Null while it is closed. */
    museumKey: string | null;
    isGuest: boolean;
    onSignIn: () => void;
}

/** Shows the museum to friends. It is closed until the player opens it, and only a saved factory can. */
export const ShareMuseum = ({ museumKey, isGuest, onSignIn }: Props) => {
    const t = useTranslations('museum.share');
    const locale = useLocale();
    const linkId = useId();
    const { share, isPending, errorCode } = useShareMuseum();
    const [copied, setCopied] = useState<string | null>(null);

    if (isGuest) {
        return (
            <Card className="items-start">
                <p>{t('guest')}</p>
                <Button onClick={onSignIn}>{t('signIn')}</Button>
            </Card>
        );
    }
    if (museumKey === null) {
        return (
            <Card className="items-start">
                <p>{t('closed')}</p>
                <p className="text-sm">{t('shows')}</p>
                <Button disabled={isPending} onClick={() => share(true)}>
                    {t('open')}
                </Button>
                <ErrorText code={errorCode} />
            </Card>
        );
    }
    const path = getPathname({ href: `/museum/${museumKey}`, locale });
    const link = `${window.location.origin}${path}`;
    return (
        <Card className="items-start">
            <label htmlFor={linkId}>{t('opened')}</label>
            <div className="flex w-full flex-wrap gap-2">
                <input
                    id={linkId}
                    readOnly
                    value={link}
                    onFocus={(event) => event.target.select()}
                    className="min-w-60 grow border-u border-ink bg-steel px-3 py-1.5"
                />
                <Button onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(link), () => setCopied(null))}>
                    {t('copy')}
                </Button>
            </div>
            <p role="status" className="text-sm">
                {copied === link ? t('copied') : t('shows')}
            </p>
            <div className="flex flex-wrap items-center gap-4">
                <a href={path} target="_blank" className="font-semibold text-money underline underline-offset-4">
                    {t('look')}
                </a>
                <Button disabled={isPending} onClick={() => share(false)}>
                    {t('close')}
                </Button>
            </div>
            <p className="text-sm">{t('closeHint')}</p>
            <ErrorText code={errorCode} />
        </Card>
    );
};
