'use client';

import { useTranslations } from 'next-intl';
import { useActionProblem } from '@/entities/factory';
import { Button } from '@/shared/ui/Button';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Plate } from '@/shared/ui/Plate';

/** Why the last sale did not happen, for example because another tab was faster. The next sale removes it. */
export const SaleProblem = ({ className }: { className: string }) => {
    const t = useTranslations('hud');
    const { code, forget } = useActionProblem('sell');
    if (!code) return null;
    return (
        <Plate className={className}>
            <ErrorText code={code} />
            <Button className="shrink-0" onClick={forget}>{t('gotIt')}</Button>
        </Plate>
    );
};
