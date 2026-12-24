import type { ComponentProps } from 'react';
import { PixelIcon } from './PixelIcon';
import type { PixelIconName } from './pixel-icons';

interface Props extends ComponentProps<'button'> {
    /** A small picture before the text. */
    icon?: PixelIconName;
}

export const Button = ({ className = '', type = 'button', icon, children, ...props }: Props) => (
    <button
        type={type}
        className={`plate plate-button cursor-pointer px-4 py-1.5 font-semibold hover:bg-steel-light aria-pressed:bg-notice aria-pressed:text-money disabled:cursor-default disabled:text-rivet disabled:hover:bg-steel ${icon ? 'inline-flex items-center justify-center gap-2.5' : ''} ${className}`}
        {...props}
    >
        {icon && <PixelIcon name={icon} className={`size-6.5 ${props.disabled ? 'opacity-40' : ''}`} />}
        {children}
    </button>
);
