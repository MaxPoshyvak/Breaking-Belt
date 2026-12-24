/**
 * Measures how long a factory needs to catch up after 7 days, together with everything it reads and writes.
 * Works in a database of its own, which it makes and deletes, so the game is not touched.
 *
 * Usage: bun run measure:settle. On the machine: see docs/deploy.md.
 */
import 'reflect-metadata';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BeltHistory, PrismaClient, toRows } from '@my-app/database';
import { createStarterFactory, HISTORY_DAYS, MAX_LINES, SLOT_MS, SLOT_SECONDS, slotStart } from '@my-app/engine';
import type { FactoryLine, FactoryState, LineFilter, MachineFilter } from '@my-app/types';
import { PrismaPg } from '@prisma/adapter-pg';
import { readEnv } from '../config/env';
import { FactoryService } from '../modules/factory/factory.service';
import { PricesService } from '../modules/prices/prices.service';
import { PrismaService } from '../modules/prisma/prisma.service';

const LIMIT_MS = 1_000;
const RUNS = 5;
const DAY_MS = 86_400_000;
const MIGRATIONS = join(__dirname, '../../../../packages/database/prisma/migrations');

const env = readEnv();
const address = new URL(env.DATABASE_URL);
address.pathname = `/measure_settle_${process.pid}`;
const databaseUrl = address.toString();
const databaseName = address.pathname.slice(1);

const lines = (count: number, filter: LineFilter): FactoryLine[] =>
    Array.from({ length: count }, (_, index) => ({
        position: index + 1,
        armLevel: 5,
        filterLevel: 3,
        filter,
        armReadyAt: 0,
        packBuffer: {},
    }));

const EVERY_LINE = Array.from({ length: MAX_LINES }, (_, index) => index + 1);
const ALL_TYPES: LineFilter = { kind: 'custom', types: ['edit', 'big_edit', 'new_article', 'hot_topic', 'ai_news'], keywords: [] };
const KEYWORDS: LineFilter = { ...ALL_TYPES, keywords: ['київ', 'prague', 'opus', 'moon', 'nothing'] };
const filter: MachineFilter = { mode: 'except', types: ['edit'] };
const packers = EVERY_LINE.map((line) => ({ kind: 'packer' as const, line, slot: 3, filter }));

const FACTORIES: Record<string, (start: FactoryState) => FactoryState> = {
    'new factory, full after 20 minutes': (start) => start,
    'everything bought: 8 lines, 4 combiners, 8 scanners, 8 packers': (start) => ({
        ...start,
        warehouseLevel: 5,
        lines: lines(MAX_LINES, ALL_TYPES).map((line) => ({
            ...line,
            filter: { kind: 'type', type: line.position % 2 === 1 ? 'edit' : 'big_edit' },
        })),
        machines: [
            ...[1, 3, 5, 7].map((line) => ({
                kind: 'combiner' as const, line, slot: 1, recipe: 'digest' as const, isFlipped: false, isOutputUp: false, trays: [0, 0] as [number, number],
            })),
            ...EVERY_LINE.map((line) => ({ kind: 'scanner' as const, line, slot: 2, readyAt: 0, speedLevel: 4, filter })),
            ...packers,
        ],
    }),
    // The warehouse is full, but one line still waits for its words, so the factory never stops completely.
    '8 lines, one of them with keywords that never match': (start) => ({
        ...start,
        warehouseLevel: 5,
        lines: lines(MAX_LINES, ALL_TYPES).map((line) => (line.position === MAX_LINES ? { ...line, filter: KEYWORDS } : line)),
        machines: packers,
    }),
    // The hardest one: the arms never stop, and the title of every box has to be read.
    '8 lines with keywords that never match': (start) => ({ ...start, lines: lines(MAX_LINES, KEYWORDS) }),
};

const migrate = async (prisma: PrismaService) => {
    const folders = readdirSync(MIGRATIONS, { withFileTypes: true }).filter((entry) => entry.isDirectory());
    for (const { name } of folders.sort((a, b) => a.name.localeCompare(b.name))) {
        const sql = readFileSync(join(MIGRATIONS, name, 'migration.sql'), 'utf8').replace(/^\s*--.*$/gm, '');
        for (const statement of sql.split(';')) if (statement.trim()) await prisma.$executeRawUnsafe(statement);
    }
};

/** A full belt: a box in every slot, in about the same mix as the real one. */
const fillBelt = async (prisma: PrismaService, now: number) => {
    const slots = (HISTORY_DAYS * DAY_MS) / SLOT_MS;
    const first = slotStart(now) - (slots - 1) * SLOT_MS;
    await prisma.$executeRaw`
        INSERT INTO "Event" ("type", "source", "title", "url", "occurredAt", "meta")
        SELECT CASE WHEN n % 90000 = 7 THEN 'ai_release' WHEN n % 120 = 0 THEN 'ai_news' WHEN n % 20 = 1 THEN 'hot_topic'
                    WHEN n % 6 = 2 THEN 'new_article' WHEN n % 5 = 3 THEN 'big_edit' ELSE 'edit' END,
               'enwiki', 'An article with a title of the usual length ' || n, 'https://en.wikipedia.org/w/index.php?diff=' || n,
               to_timestamp(${first / 1000}::float8 + n * ${SLOT_SECONDS}::int), '{"bytes":120}'
        FROM generate_series(1, ${slots}::int) AS n`;
    await prisma.$executeRaw`
        INSERT INTO "BeltMinute" ("minute", "slotSeconds", "boxes")
        SELECT date_trunc('minute', at), ${SLOT_SECONDS}::int,
               jsonb_agg(jsonb_build_array(extract(second FROM at)::int / ${SLOT_SECONDS}::int, "type", "id") ORDER BY at)
        FROM (SELECT "id", "type", "occurredAt" - ${SLOT_SECONDS}::int * interval '1 second' AS at FROM "Event") AS box GROUP BY 1`;
    await prisma.$executeRawUnsafe('ANALYZE');
    return slots;
};

const measure = async (prisma: PrismaService, service: FactoryService, state: FactoryState): Promise<number> => {
    const { lines: lineRows, machines, stacks, ...columns } = toRows(state);
    const { id } = await prisma.user.create({
        data: {
            factory: {
                create: {
                    ...columns,
                    lines: { createMany: { data: lineRows } },
                    stacks: { createMany: { data: stacks } },
                    machines: { createMany: { data: machines } },
                },
            },
        },
    });
    const startedAt = performance.now();
    await service.getFactory(id);
    return performance.now() - startedAt;
};

const main = async () => {
    const admin = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 1 }) });
    await admin.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
    const prisma = new PrismaService({ ...env, DATABASE_URL: databaseUrl });
    let isSlow = false;
    try {
        await migrate(prisma);
        console.log(`Belt slots: ${await fillBelt(prisma, Date.now())}`);
        const service = new FactoryService(prisma, new BeltHistory(), new PricesService(prisma));
        for (const [name, change] of Object.entries(FACTORIES)) {
            const state = change(createStarterFactory(Date.now() - HISTORY_DAYS * DAY_MS));
            const times: number[] = [];
            for (let run = 0; run < RUNS; run++) times.push(await measure(prisma, service, state));
            const text = times.map((time) => `${Math.round(time)} ms`).join(', ');
            isSlow ||= Math.max(...times) > LIMIT_MS;
            console.log(`${name}: ${text}`);
        }
    } finally {
        await prisma.$disconnect();
        await admin.$executeRawUnsafe(`DROP DATABASE "${databaseName}" WITH (FORCE)`);
        await admin.$disconnect();
    }
    console.log(isSlow ? `Slower than ${LIMIT_MS} ms` : `Always under ${LIMIT_MS} ms`);
    process.exitCode = isSlow ? 1 : 0;
};

void main();
