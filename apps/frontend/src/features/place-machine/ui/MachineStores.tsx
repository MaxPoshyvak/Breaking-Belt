import type { ReactNode } from 'react';

/** The racks of one machine. They share the whole width, so no empty strip is left next to them. */
export const MachineStores = ({ children }: { children: ReactNode }) => (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(--spacing(52),1fr))] gap-x-2 gap-y-3">{children}</ul>
);
