import type { ReactNode } from 'react';

interface Props {
    title?: ReactNode;
    titleId?: string;
    /** Stands at the right end of the title. */
    aside?: ReactNode;
    className?: string;
    children: ReactNode;
}

/** One part of a window. Everything that belongs together lies on one dark plate. */
export const Card = ({ title, titleId, aside, className = '', children }: Props) => (
    <section className={`flex min-w-0 flex-col gap-3 bg-steel-shade p-3 ${className}`}>
        {title && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h3 id={titleId} className="text-lg leading-tight font-semibold">
                    {title}
                </h3>
                {aside}
            </div>
        )}
        {children}
    </section>
);
