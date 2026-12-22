'use client';

import { SIGN_IN_PROVIDERS, type Me } from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useSignInProviders } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { useDisconnect } from '../hooks/useDisconnect';
import { useSignIn } from '../hooks/useSignIn';

/** Ways to sign in of a saved player: connects more of them or disconnects one. The last one stays. */
export const ConnectedAccounts = ({ me, labelId }: { me: Me; labelId: string }) => {
    const t = useTranslations('account');
    const available = useSignInProviders();
    const connecting = useSignIn();
    const disconnecting = useDisconnect();
    const isPending = connecting.isPending || disconnecting.isPending;
    const isLast = me.identities.length === 1;
    return (
        <>
            <ul aria-labelledby={labelId} className="flex flex-col gap-2">
                {SIGN_IN_PROVIDERS.map((provider) => {
                    const identity = me.identities.find((one) => one.provider === provider);
                    if (!identity && !available.includes(provider)) return null;
                    const name = t(`provider.${provider}`);
                    return (
                        <li key={provider} className="flex min-h-10 items-center justify-between gap-3">
                            <span className={identity ? '' : 'text-rivet'}>{name}</span>
                            {!identity && (
                                <Button
                                    aria-label={t('connectName', { name })}
                                    disabled={isPending}
                                    onClick={() => connecting.signIn(provider)}
                                >
                                    {t('connect')}
                                </Button>
                            )}
                            {identity && isLast && <span className="text-sm text-rivet">{t('connected')}</span>}
                            {identity && !isLast && (
                                <Button
                                    aria-label={t('disconnectName', { name })}
                                    disabled={isPending}
                                    onClick={() => disconnecting.disconnect(identity.id)}
                                >
                                    {t('disconnect')}
                                </Button>
                            )}
                        </li>
                    );
                })}
            </ul>
            {isLast && <p className="text-sm">{t('last')}</p>}
            <ErrorText code={connecting.errorCode ?? disconnecting.errorCode} />
        </>
    );
};
