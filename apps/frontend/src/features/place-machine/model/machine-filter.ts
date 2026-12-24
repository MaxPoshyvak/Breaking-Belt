import { isRare } from '@my-app/engine';
import { EVENT_TYPES, PRODUCT_TYPES, type GoodsType, type MachineFilter } from '@my-app/types';

/** What can be chosen. Rare boxes ride past every machine. */
export const FILTER_GROUPS = [
    { name: 'boxes', types: EVENT_TYPES.filter((type) => !isRare(type)) },
    { name: 'products', types: PRODUCT_TYPES },
] as const;

export const switchType = (filter: MachineFilter, type: GoodsType): MachineFilter => ({
    ...filter,
    types: filter.types.includes(type) ? filter.types.filter((one) => one !== type) : [...filter.types, type],
});

/** The order in which the types were pressed does not matter. */
export const isSameMachineFilter = (a: MachineFilter, b: MachineFilter): boolean =>
    a.mode === b.mode && a.types.length === b.types.length && a.types.every((type) => b.types.includes(type));
