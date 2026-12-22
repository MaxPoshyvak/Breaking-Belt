import { afterEach, expect, test } from 'bun:test';
import { WikipediaStream } from '../src/sources/wikipedia/stream';

let cleanUp: (() => Promise<void>)[] = [];
afterEach(async () => {
    for (const run of cleanUp) await run();
    cleanUp = [];
});

/** A local stand-in for the Wikipedia stream. `answer` builds the reply to connection number `n`. */
const serve = (answer: (n: number, request: Request) => Response) => {
    let connections = 0;
    const server = Bun.serve({ port: 0, idleTimeout: 0, fetch: (request) => answer(++connections, request) });
    cleanUp.push(() => server.stop(true));
    return { url: server.url.href };
};

const sse = (body: string) => new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
const messages = (...ids: number[]) => ids.map((id) => `id: [{"offset":${id}}]\ndata: ${id}\n\n`).join('');

const collect = (url: string, count: number, options: { lastEventId?: string; silenceMs?: number } = {}) => {
    const got: string[] = [];
    return new Promise<string[]>((resolve) => {
        const stream = new WikipediaStream({
            url,
            userAgent: 'BreakingBelt/1.0 (+https://game.example)',
            backoffMs: 5,
            ...options,
            onMessage: (data) => {
                got.push(data);
                if (got.length === count) resolve(got);
            },
        });
        cleanUp.unshift(() => stream.stop());
        stream.start();
    });
};

test('continues from the last event after the server closes the connection', async () => {
    const asked: (string | null)[] = [];
    const agents = new Set<string | null>();
    const { url } = serve((n, request) => {
        asked.push(request.headers.get('last-event-id'));
        agents.add(request.headers.get('user-agent'));
        return n > 2 ? sse(': wait\n\n') : sse(n === 1 ? messages(1, 2) : messages(3, 4));
    });
    expect(await collect(url, 4)).toEqual(['1', '2', '3', '4']);
    expect(asked.slice(0, 2)).toEqual([null, '[{"offset":2}]']);
    expect([...agents]).toEqual(['BreakingBelt/1.0 (+https://game.example)']);
});

test('comes back after errors', async () => {
    const { url } = serve((n) => (n < 3 ? new Response('busy', { status: 503 }) : sse(messages(7))));
    expect(await collect(url, 1)).toEqual(['7']);
});

test('forgets a place the server does not accept', async () => {
    const { url } = serve((_, request) =>
        request.headers.get('last-event-id') === 'broken' ? new Response('', { status: 400 }) : sse(messages(1)),
    );
    expect(await collect(url, 1, { lastEventId: 'broken' })).toEqual(['1']);
});

test('reconnects when the connection goes silent', async () => {
    const { url } = serve((n) =>
        n === 1
            ? new Response(new ReadableStream({ start: (c) => c.enqueue(new TextEncoder().encode(messages(1))) }))
            : sse(messages(2)),
    );
    expect(await collect(url, 2, { silenceMs: 50 })).toEqual(['1', '2']);
});
