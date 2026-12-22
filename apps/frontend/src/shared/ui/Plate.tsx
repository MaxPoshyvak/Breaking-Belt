import type { ComponentProps } from 'react';

const RIVETS = ['top-u left-u', 'top-u right-u', 'bottom-u left-u', 'right-u bottom-u'];

/** A dark steel plate with rivets. Every panel of the interface is one. */
export const Plate = ({ className = '', children, ...props }: ComponentProps<'div'>) => (
    <div className={`plate relative ${className}`} {...props}>
        {RIVETS.map((place) => (
            <span key={place} aria-hidden className={`absolute size-u bg-rivet ${place}`} />
        ))}
        {children}
    </div>
);
