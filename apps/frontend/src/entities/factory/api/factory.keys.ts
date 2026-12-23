import type { FactoryAction } from './factory.service';

export const factoryKeys = {
    all: ['factory'] as const,
    view: () => [...factoryKeys.all, 'view'] as const,
    /** Mutations, by the kind of the action. */
    action: (kind: FactoryAction['kind']) => [...factoryKeys.all, 'action', kind] as const,
    museum: () => [...factoryKeys.all, 'museum'] as const,
    /** The page that everybody can see. */
    publicMuseum: (key: string) => [...factoryKeys.all, 'publicMuseum', key] as const,
    shareMuseum: () => [...factoryKeys.all, 'shareMuseum'] as const,
    prices: () => [...factoryKeys.all, 'prices'] as const,
};
