'use client';

import type { MuseumPicture } from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { GoodsIcon } from '@/entities/belt-event';

interface Props<T extends MuseumPicture> {
    pictures: readonly T[];
    /** What the owner can do with a picture. */
    action?: (picture: T) => ReactNode;
}

/** A brick wall with rare boxes in gold frames. Under each one is what it was, when it came and where to read about it. */
export const Wall = <T extends MuseumPicture>({ pictures, action }: Props<T>) => {
    const t = useTranslations('museum');
    const tType = useTranslations('eventType');
    const format = useFormatter();
    return (
        <ul className="bricks grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-5 gap-y-6 p-5">
            {pictures.map((picture) => (
                <li key={`${picture.caughtAt} ${picture.url}`} className="flex flex-col items-center gap-3">
                    <div className="frame-gold">
                        <div className="flex size-25 items-center justify-center bg-cream">
                            <GoodsIcon type={picture.type} scale={4} />
                        </div>
                    </div>
                    <div className="plate flex w-full grow flex-col gap-1 px-3 py-2">
                        <p className="text-sm font-semibold text-money">{tType(picture.type)}</p>
                        <h3 dir="auto" className="font-semibold leading-snug wrap-anywhere">
                            {picture.title}
                        </h3>
                        <time dateTime={new Date(picture.caughtAt).toISOString()} className="text-sm">
                            {format.dateTime(new Date(picture.caughtAt), { dateStyle: 'long' })}
                        </time>
                        <a
                            href={picture.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t('sourceOf', { title: picture.title })}
                            className="mt-auto self-start pt-1 font-semibold text-money underline underline-offset-4"
                        >
                            {t('source')}
                        </a>
                        {action?.(picture)}
                    </div>
                </li>
            ))}
        </ul>
    );
};
