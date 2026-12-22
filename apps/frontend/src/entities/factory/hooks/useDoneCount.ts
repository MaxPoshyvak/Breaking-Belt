'use client';

import { useMutationState } from '@tanstack/react-query';
import { factoryKeys } from '../api/factory.keys';
import type { FactoryAction } from '../api/factory.service';

/** How many actions of this kind went well in the last minutes. It grows with each one, so a scene can react to it. */
export const useDoneCount = (kind: FactoryAction['kind']): number =>
    useMutationState({ filters: { mutationKey: factoryKeys.action(kind), status: 'success' }, select: () => null }).length;
