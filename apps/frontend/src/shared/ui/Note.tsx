import type { ReactNode } from 'react';
import { PixelIcon } from './PixelIcon';

interface Props {
    kind: 'done' | 'warning';
    className?: string;
    children: ReactNode;
}

/** One short sentence about how something is doing: a green tick, or a yellow sign when the player has to do something. */
export const Note = ({ kind, className = '', children }: Props) => (
    <p className={`flex items-start gap-2 ${kind === 'done' ? 'text-done' : 'text-money'} ${className}`}>
        <PixelIcon name={kind} className="mt-1 size-3.25" />
        <span className="min-w-0">{children}</span>
    </p>
);
