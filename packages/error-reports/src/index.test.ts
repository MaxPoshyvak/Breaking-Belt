import { expect, test } from 'bun:test';
import type { SdkEvent } from 'hubsnag';
import { reportOptions } from './index';
import { createThrottle } from './throttle';

const event = (change: Partial<SdkEvent>): SdkEvent => ({
    eventId: '1',
    occurredAt: '2026-12-24T12:00:00.000Z',
    type: 'Error',
    message: 'Broken',
    stack: null,
    url: null,
    userAgent: null,
    env: null,
    release: null,
    context: null,
    ...change,
});
const send = (change: Partial<SdkEvent>, secrets: string[] = []) =>
    reportOptions({ key: 'ph_test', secrets })!.beforeSend!(event(change));

test('nothing is sent without a key', () => {
    expect(reportOptions({ key: undefined })).toBeNull();
    expect(reportOptions({ key: '' })).toBeNull();
});

test('secrets are hidden wherever they show up', () => {
    const sent = send(
        {
            message: 'POST /bot123:secret-token failed',
            stack: 'Error: 123:secret-token\n    at send (bot.ts:1:1)',
            context: { reason: 'wrong 123:secret-token', tries: 3 },
        },
        ['123:secret-token', '4000'],
    );
    expect(JSON.stringify(sent)).not.toContain('secret-token');
    expect(sent?.context).toEqual({ reason: 'wrong [Filtered]', tries: 3 });
});

test('a Prisma error keeps the reason and loses the values of the query', () => {
    const message = '\nInvalid `prisma.user.create()` invocation:\n\n{\n  data: { tokenHash: "abc" }\n}\n\nUnique constraint failed';
    const sent = send({
        type: 'PrismaClientKnownRequestError',
        message,
        stack: `PrismaClientKnownRequestError: ${message}\n    at create (user.ts:1:1)`,
    });
    expect(sent?.message).toBe('Unique constraint failed');
    expect(sent?.stack).toBe('PrismaClientKnownRequestError: Unique constraint failed\n    at create (user.ts:1:1)');
});

test('a stack that never enters our code is dropped', () => {
    const foreign = 'Error: x\n    at request (/app/node_modules/@prisma/client/client.js:1:1)\n    at processTicksAndRejections (native:7:39)';
    expect(send({ stack: foreign })?.stack).toBeNull();
    const ours = `${foreign}\n    at getPrices (/app/apps/backend/dist/prices.js:1:1)`;
    expect(send({ stack: ours })?.stack).toBe(ours);
});

test('the address of a page has no query and no museum key', () => {
    expect(send({ url: 'https://game.example/uk/museum/k3y?from=chat#top' })?.url).toBe('https://game.example/uk/museum/[Filtered]');
    expect(send({ url: 'https://game.example/uk?error=X' })?.url).toBe('https://game.example/uk');
});

test('errors of browser extensions are not ours', () => {
    expect(send({ stack: 'Error: x\n    at chrome-extension://abc/content.js:1:1' })).toBeNull();
});

test('the same error is sent once a minute, and all errors together have a limit', () => {
    const isAllowed = createThrottle();
    expect([isAllowed('a', 0), isAllowed('a', 59_000), isAllowed('a', 60_000)]).toEqual([true, false, true]);
    const different = Array.from({ length: 50 }, (_, index) => isAllowed(`error ${index}`, 61_000));
    expect(different.filter(Boolean)).toHaveLength(19);
});
