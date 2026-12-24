'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { CloseButton } from './CloseButton';
import { Plate } from './Plate';

interface Props {
    /** Without a title something inside must have this id. */
    titleId: string;
    title?: ReactNode;
    titleClass?: string;
    /** A modal dialog dims the factory. Otherwise it stays usable around the dialog. */
    modal?: boolean;
    /** Puts a wooden frame around the plate. */
    framed?: boolean;
    className?: string;
    onClose: () => void;
    children: ReactNode;
}

/**
 * Opens when it is mounted. Escape and the cross close it, and the focus goes back to where it was.
 * The title and the cross stay in sight while the rest scrolls.
 */
export const Dialog = ({ titleId, title, titleClass = 'text-2xl font-semibold', modal = false, framed = false, className = '', onClose, children }: Props) => {
    const ref = useRef<HTMLDialogElement>(null);
    const t = useTranslations('dialog');

    useEffect(() => {
        const dialog = ref.current;
        const before = document.activeElement;
        if (modal) dialog?.showModal();
        else dialog?.show();
        return () => {
            dialog?.close();
            if (before instanceof HTMLElement) before.focus({ preventScroll: true });
        };
    }, [modal]);

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        onClose();
    };

    return (
        <dialog
            ref={ref}
            aria-labelledby={titleId}
            onKeyDown={onKeyDown}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            className={`max-h-[calc(100dvh-1rem)] overflow-hidden bg-transparent open:flex text-cream backdrop:bg-ink/50 max-sm:max-w-[calc(100vw-1rem)] ${className}`}
        >
            <div className={`flex min-h-0 w-full flex-col ${framed ? 'frame' : ''}`}>
                <Plate className="flex min-h-0 flex-col">
                    <div className="absolute top-3 right-3 z-10 low:top-1 low:right-1">
                        <CloseButton label={t('close')} onClick={onClose} />
                    </div>
                    {title && (
                        <h2 id={titleId} className={`shrink-0 pt-5 pr-16 pb-3 pl-6 max-sm:pl-4 ${titleClass} low:py-2 low:text-lg`}>
                            {title}
                        </h2>
                    )}
                    <div className={`flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-6 pb-6 max-sm:px-4 max-sm:pb-4 ${title ? 'pt-1' : 'pt-6'}`}>{children}</div>
                </Plate>
            </div>
        </dialog>
    );
};
