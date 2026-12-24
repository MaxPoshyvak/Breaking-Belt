import { afterEach, expect, test } from 'bun:test';
import { type ArgumentsHost, ConflictException, Logger } from '@nestjs/common';
import { close, init } from 'hubsnag/node';
import { HttpExceptionFilter } from '../src/common/http-exception.filter';

Logger.overrideLogger(false);
afterEach(() => close());

const answerTo = (exception: unknown) => {
    const reports: unknown[] = [];
    init({
        apiKey: 'ph_test',
        endpoint: 'http://hub.example',
        captureGlobalErrors: false,
        beforeSend: ({ message, context }) => (reports.push({ message, context }), null),
    });
    let status = 0;
    const response = { headersSent: false, status: (code: number) => ((status = code), response), json: () => response };
    const request = { method: 'POST', url: '/api/museum/secret-key', route: { path: '/api/museum/:key' } };
    const host = { switchToHttp: () => ({ getResponse: () => response, getRequest: () => request }) };
    new HttpExceptionFilter().catch(exception, host as unknown as ArgumentsHost);
    return { status, reports };
};

test('an unexpected error is reported with the pattern of the address, not the address', () => {
    expect(answerTo(new Error('Broken'))).toEqual({
        status: 500,
        reports: [{ message: 'Broken', context: { method: 'POST', route: '/api/museum/:key' } }],
    });
});

test('refusals and requests that can not be read are not reported', () => {
    expect(answerTo(new ConflictException('Too late')).reports).toEqual([]);
    expect(answerTo(Object.assign(new Error('request aborted'), { status: 400 })).reports).toEqual([]);
});
