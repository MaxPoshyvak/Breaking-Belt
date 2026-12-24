'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { captureException } from 'hubsnag/browser';
import { useState, type ReactNode } from 'react';
import { ApiError } from './apiClient';

/** React Query catches everything. An `ApiError` is an answer of the server, anything else is a mistake in our code. */
const onError = (error: Error) => {
    if (!(error instanceof ApiError)) captureException(error);
};
const createClient = () =>
    new QueryClient({ queryCache: new QueryCache({ onError }), mutationCache: new MutationCache({ onError }) });

export const QueryProvider = ({ children }: { children: ReactNode }) => {
    const [client] = useState(createClient);
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};
