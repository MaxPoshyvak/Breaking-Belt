'use client';

import { useFactoryAction } from '@/entities/factory';

/** Delivers an order or refuses it. `errorCode` says why the last try has failed. */
export const useOrderActions = () => {
    const delivery = useFactoryAction('deliverOrder');
    const refusal = useFactoryAction('refuseOrder');
    return {
        isPending: delivery.isPending || refusal.isPending,
        errorCode: delivery.errorCode ?? refusal.errorCode,
        deliver: (id: number) => delivery.run({ kind: 'deliverOrder', id }),
        refuse: (id: number) => refusal.run({ kind: 'refuseOrder', id }),
    };
};
