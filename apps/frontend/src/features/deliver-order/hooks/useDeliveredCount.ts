'use client';

import { useDoneCount } from '@/entities/factory';

/** Grows with every delivered order, so the second truck knows when to drive away. */
export const useDeliveredCount = () => useDoneCount('deliverOrder');
