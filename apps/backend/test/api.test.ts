import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BELT_CHANNEL } from '@my-app/types';
import Redis from 'ioredis';
import { AppModule } from '../src/app.module';
import type { Env } from '../src/config/env';
import { PrismaService } from '../src/modules/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

/** These need a real database and Redis. CI has both; locally set the two variables (tables are emptied!). */
const databaseUrl = process.env.TEST_DATABASE_URL;
const redisUrl = process.env.TEST_REDIS_URL;

describe.skipIf(!databaseUrl || !redisUrl)('API', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let api: string;
    const redis = redisUrl ? new Redis(redisUrl) : undefined;

    beforeAll(async () => {
        const env: Env = {
            NODE_ENV: 'test',
            PORT: 0,
            DATABASE_URL: databaseUrl!,
            REDIS_URL: redisUrl!,
            CORS_ORIGINS: ['https://game.example'],
        };
        const module = await Test.createTestingModule({ imports: [AppModule.forRoot(env)] }).compile();
        app = module.createNestApplication({ forceCloseConnections: true, logger: false });
        setupApp(app, env);
        await app.listen(0);
        api = `${await app.getUrl()}/api`.replace('[::1]', 'localhost');
        prisma = app.get(PrismaService);
    });
    beforeEach(async () => {
        await prisma.$executeRaw`TRUNCATE "Event", "BeltMinute" RESTART IDENTITY`;
    });
    afterAll(async () => {
        await app.close();
        redis?.disconnect();
    });

    const addEvent = (title: string) =>
        prisma.event.create({
            data: {
                type: 'edit',
                source: 'ukwiki',
                title,
                url: 'https://uk.wikipedia.org/w/index.php?diff=1',
                occurredAt: new Date('2026-12-22T12:00:00Z'),
                meta: { bytes: 5 },
            },
        });

    test('a box card is public', async () => {
        const { id } = await addEvent('Київ');
        const response = await fetch(`${api}/events/${id}`);
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            success: true,
            data: {
                id,
                type: 'edit',
                source: 'ukwiki',
                title: 'Київ',
                url: 'https://uk.wikipedia.org/w/index.php?diff=1',
                occurredAt: '2026-12-22T12:00:00.000Z',
                meta: { bytes: 5 },
            },
        });
    });

    test.each([
        ['events/999', 404, 'EVENT_NOT_FOUND'],
        ['events/abc', 400, 'VALIDATION_FAILED'],
        ['events/99999999999', 400, 'VALIDATION_FAILED'],
        ['nothing-here', 404, 'NOT_FOUND'],
    ])('%s answers %i with a code', async (path, status, code) => {
        const response = await fetch(`${api}/${path}`);
        expect(response.status).toBe(status);
        expect(await response.json()).toEqual({
            success: false,
            error: expect.any(String),
            statusCode: status,
            code,
        });
    });

    test('recent boxes come in order and only from the last 2 minutes', async () => {
        const [a, b, c] = [await addEvent('a'), await addEvent('b'), await addEvent('c')];
        const minute = Math.floor(Date.now() / 60_000) * 60_000;
        await prisma.beltMinute.createMany({
            data: [
                { minute: new Date(minute - 60_000), boxes: [[20, 'edit', b.id], [3, 'edit', a.id]] },
                { minute: new Date(minute - 5 * 60_000), boxes: [[0, 'edit', c.id]] },
            ],
        });
        const { data } = (await (await fetch(`${api}/belt/recent`)).json()) as { data: unknown };
        expect(data).toEqual({
            now: expect.any(Number),
            slots: [
                { slotAt: minute - 60_000 + 6000, box: { eventId: a.id, type: 'edit', title: 'a' } },
                { slotAt: minute - 60_000 + 40_000, box: { eventId: b.id, type: 'edit', title: 'b' } },
            ],
        });
    });

    test('two browsers get the same slot, and health follows the worker', async () => {
        expect((await fetch(`${api}/health`)).status).toBe(503);

        const read = async (count: number) => {
            const response = await fetch(`${api}/belt/stream`);
            expect(response.headers.get('content-type')).toContain('text/event-stream');
            const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
            let text = '';
            while (text.split('data: ').length <= count) text += (await reader.read()).value ?? '';
            await reader.cancel();
            return text.match(/(?<=data: ).+/g)!.map((line) => JSON.parse(line) as unknown);
        };
        const slot = { slotAt: Date.now(), box: { eventId: 1, type: 'edit', title: 'Київ' } };
        const readers = Promise.all([read(2), read(2)]);
        await Bun.sleep(200);
        await redis!.publish(BELT_CHANNEL, JSON.stringify(slot));
        await redis!.publish(BELT_CHANNEL, 'broken');
        await redis!.publish(BELT_CHANNEL, JSON.stringify({ slotAt: slot.slotAt, box: null }));

        const expected = [slot, { slotAt: slot.slotAt, box: null }];
        expect(await readers).toEqual([expected, expected]);
        expect((await fetch(`${api}/health`)).status).toBe(200);
    });

    test('only the game may read the API from a browser', async () => {
        const origin = async (from: string) =>
            (await fetch(`${api}/belt/recent`, { headers: { Origin: from } })).headers.get('access-control-allow-origin');
        expect(await origin('https://game.example')).toBe('https://game.example');
        expect(await origin('https://evil.example')).toBeNull();
    });
});
