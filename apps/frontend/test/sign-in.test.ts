import { expect, test } from 'bun:test';
import { signInErrorIn } from '../src/features/sign-in/model/sign-in-error';
import { readStarted } from '../src/features/sign-in/server/started-cookie';

test('the page explains only codes it knows', () => {
    expect(signInErrorIn('')).toBeNull();
    expect(signInErrorIn('?error=IDENTITY_TAKEN')).toBe('IDENTITY_TAKEN');
    // What NextAuth says after "Cancel" on the page of a provider.
    expect(signInErrorIn('?error=OAuthCallbackError')).toBe('SIGN_IN_FAILED');
    expect(signInErrorIn('?error=<b>hello</b>')).toBe('SIGN_IN_FAILED');
});

test('a broken cookie is the same as none', () => {
    expect(readStarted(undefined)).toBeNull();
    expect(readStarted('{"upgradeToken":')).toBeNull();
    expect(readStarted('{"upgradeToken":"short"}')).toBeNull();
    expect(readStarted('{"openedAt":1790000000000}')).toEqual({ openedAt: 1_790_000_000_000 });
});
