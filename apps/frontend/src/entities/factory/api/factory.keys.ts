export const factoryKeys = {
    all: ['factory'] as const,
    view: () => [...factoryKeys.all, 'view'] as const,
    prices: () => [...factoryKeys.all, 'prices'] as const,
};
