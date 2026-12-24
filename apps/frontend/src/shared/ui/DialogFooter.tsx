import type { ReactNode } from 'react';

/** The main buttons of a window. They stay in sight while the rest scrolls. It has to be the last thing in the dialog. */
export const DialogFooter = ({ children }: { children: ReactNode }) => (
    <div className="sticky -bottom-6 z-10 -mx-6 -mb-6 flex flex-col gap-2 border-t-u border-ink bg-hud px-6 py-3 low:py-1 max-sm:-mx-4 max-sm:-bottom-4 max-sm:-mb-4 max-sm:px-4">
        {children}
    </div>
);
