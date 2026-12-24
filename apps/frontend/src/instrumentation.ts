import type { Instrumentation } from 'next';

/** Next.js calls this for every error of a page or a route on the server. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, { routePath, routeType }) => {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    const { reportServerError } = await import('@/shared/lib/error-reports/report-server-error');
    // The pattern of the address: the real one can hold a key.
    await reportServerError(error, { method: request.method, route: routePath, routeType });
};
