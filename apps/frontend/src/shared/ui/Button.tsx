import type { ComponentProps } from 'react';

export const Button = ({ className = '', type = 'button', ...props }: ComponentProps<'button'>) => (
    <button
        type={type}
        className={`plate plate-button cursor-pointer px-4 py-1.5 font-semibold hover:bg-steel-light aria-pressed:text-money disabled:cursor-default disabled:text-rivet disabled:hover:bg-steel ${className}`}
        {...props}
    />
);
