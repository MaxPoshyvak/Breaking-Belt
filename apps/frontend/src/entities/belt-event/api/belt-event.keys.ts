export const beltEventKeys = {
    all: ['belt-events'] as const,
    details: () => [...beltEventKeys.all, 'detail'] as const,
    detail: (id: number) => [...beltEventKeys.details(), id] as const,
};
