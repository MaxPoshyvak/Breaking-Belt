export const userKeys = {
    all: ['user'] as const,
    me: () => [...userKeys.all, 'me'] as const,
    providers: () => [...userKeys.all, 'providers'] as const,
};
