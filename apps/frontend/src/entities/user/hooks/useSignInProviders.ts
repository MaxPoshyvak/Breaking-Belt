'use client';

import type { SignInProvider } from '@my-app/types';
import { useQuery } from '@tanstack/react-query';
import { listSignInProviders } from '@/shared/api/session';
import { userKeys } from '../api/user.keys';

const NONE: SignInProvider[] = [];

/** Ways to sign in that this site has. Empty when none is set up. */
export const useSignInProviders = (): SignInProvider[] =>
    useQuery({ queryKey: userKeys.providers(), queryFn: listSignInProviders, staleTime: Infinity }).data ?? NONE;
