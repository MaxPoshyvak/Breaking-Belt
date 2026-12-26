import {
    factoryViewSchema,
    museumSchema,
    pricesSchema,
    publicMuseumSchema,
    type BuyMachineRequest,
    type FactoryView,
    type LineFilter,
    type MachinePlace,
    type MoveMachineRequest,
    type Museum,
    type Prices,
    type PublicMuseum,
    type SaleRequest,
    type SetCombinerRequest,
    type EmptyShelfRequest,
    type FeedCombinerRequest,
    type SetMachineFilterRequest,
    type UpgradeRequest,
} from '@my-app/types';
import { apiClient } from '@/shared/api/apiClient';

/** One change of the factory. The server checks everything and answers with the whole new state. */
export type FactoryAction =
    | { kind: 'sell'; sale: SaleRequest }
    | { kind: 'upgrade'; upgrade: UpgradeRequest }
    | { kind: 'addLine' }
    | { kind: 'setFilter'; line: number; filter: LineFilter }
    | { kind: 'buyMachine'; machine: BuyMachineRequest }
    | { kind: 'moveMachine'; move: MoveMachineRequest }
    | { kind: 'removeMachine'; place: MachinePlace }
    | { kind: 'setCombiner'; combiner: SetCombinerRequest }
    | { kind: 'feedCombiner'; request: FeedCombinerRequest }
    | { kind: 'emptyTray'; request: FeedCombinerRequest }
    | { kind: 'feedShelf'; request: EmptyShelfRequest }
    | { kind: 'setMachineFilter'; request: SetMachineFilterRequest }
    | { kind: 'emptyShelf'; request: EmptyShelfRequest }
    | { kind: 'deliverOrder'; id: number }
    | { kind: 'refuseOrder'; id: number }
    | { kind: 'hangUp'; eventId: number }
    | { kind: 'takeDown'; eventId: number };

const toRequest = (action: FactoryAction): { method: 'POST' | 'PATCH' | 'DELETE'; path: string; body?: unknown } => {
    switch (action.kind) {
        case 'sell':
            return { method: 'POST', path: '/sales', body: action.sale };
        case 'upgrade':
            return { method: 'POST', path: '/upgrades', body: action.upgrade };
        case 'addLine':
            return { method: 'POST', path: '/lines' };
        case 'setFilter':
            return { method: 'PATCH', path: `/lines/${action.line}/filter`, body: { filter: action.filter } };
        case 'buyMachine':
            return { method: 'POST', path: '/machines', body: action.machine };
        case 'moveMachine':
            return { method: 'PATCH', path: '/machines', body: action.move };
        case 'removeMachine':
            return { method: 'DELETE', path: `/machines/${action.place.line}/${action.place.slot}` };
        case 'setCombiner':
            return { method: 'PATCH', path: '/combiners', body: action.combiner };
        case 'feedCombiner':
            return { method: 'POST', path: '/combiners/parts', body: action.request };
        case 'emptyTray':
            return { method: 'PATCH', path: '/combiners/parts', body: action.request };
        case 'feedShelf':
            return { method: 'POST', path: '/machines/shelf', body: action.request };
        case 'setMachineFilter':
            return { method: 'PATCH', path: '/machines/filter', body: action.request };
        case 'emptyShelf':
            return { method: 'PATCH', path: '/machines/shelf', body: action.request };
        case 'deliverOrder':
            return { method: 'POST', path: `/orders/${action.id}/delivery` };
        case 'refuseOrder':
            return { method: 'DELETE', path: `/orders/${action.id}` };
        case 'hangUp':
            return { method: 'POST', path: `/museum/${action.eventId}` };
        case 'takeDown':
            return { method: 'DELETE', path: `/museum/${action.eventId}` };
    }
};

export const factoryService = {
    getView: async (signal?: AbortSignal): Promise<FactoryView> =>
        factoryViewSchema.parse(await apiClient('/factory', { asPlayer: true, signal, cache: 'no-store' })),

    getPrices: async (signal?: AbortSignal): Promise<Prices> =>
        pricesSchema.parse(await apiClient('/prices', { signal })),

    getMuseum: async (signal?: AbortSignal): Promise<Museum> =>
        museumSchema.parse(await apiClient('/museum', { asPlayer: true, signal, cache: 'no-store' })),

    shareMuseum: async (isPublic: boolean): Promise<Museum> =>
        museumSchema.parse(await apiClient('/museum', { asPlayer: true, method: 'PATCH', body: JSON.stringify({ isPublic }) })),

    getPublicMuseum: async (key: string, signal?: AbortSignal): Promise<PublicMuseum> =>
        publicMuseumSchema.parse(await apiClient(`/museums/${encodeURIComponent(key)}`, { signal, cache: 'no-store' })),

    change: async (action: FactoryAction, idempotencyKey: string): Promise<FactoryView> => {
        const { method, path, body } = toRequest(action);
        return factoryViewSchema.parse(
            await apiClient(`/factory${path}`, {
                asPlayer: true,
                method,
                headers: { 'Idempotency-Key': idempotencyKey },
                body: body === undefined ? undefined : JSON.stringify(body),
            }),
        );
    },
};
