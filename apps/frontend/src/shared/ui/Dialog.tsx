'use client';

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Plate } from './Plate';

interface Props {
    titleId: string;
    /** A modal dialog dims the factory. Otherwise it stays usable around the dialog. */
    modal?: boolean;
    /** Puts a wooden frame around the plate. */
    framed?: boolean;
    className?: string;
    onClose: () => void;
    children: ReactNode;
}

/** Opens when it is mounted. Escape closes it, and the focus goes back to where it was. */
export const Dialog = ({ titleId, modal = false, framed = false, className = '', onClose, children }: Props) => {
    const ref = useRef<HTMLDialogElement>(null);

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
            className={`max-h-[calc(100dvh-1rem)] overflow-y-auto bg-transparent text-cream backdrop:bg-ink/50 ${className}`}
        >
            <div className={framed ? 'frame' : ''}>
                <Plate className="flex flex-col gap-3 p-6">{children}</Plate>
            </div>
        </dialog>
    );
};
