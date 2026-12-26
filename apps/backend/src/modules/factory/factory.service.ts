import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BeltHistory, factoryParts, Prisma, toRows, toState } from '@my-app/database';
import {
    buyLine,
    buyMachine,
    buyUpgrade,
    deliverOrder,
    feedCombiner,
    GameError,
    hangUp,
    moveMachine,
    refuseOrder,
    removeMachine,
    sell,
    setCombiner,
    emptyShelf,
    emptyTray,
    packByHand,
    setMachineFilter,
    setFilter,
    summarizeCatches,
    takeDown,
    wasAway,
    type Catch,
} from '@my-app/engine';
import {
    awayReportSchema,
    factoryViewSchema,
    safeItemSchema,
    type AwayReport,
    type BuyMachineRequest,
    type FactoryState,
    type FactoryView,
    type LineFilter,
    type MachinePlace,
    type MoveMachineRequest,
    type PriceMultipliers,
    type SaleRequest,
    type SetCombinerRequest,
    type EmptyShelfRequest,
    type FeedCombinerRequest,
    type SetMachineFilterRequest,
    type UpgradeRequest,
} from '@my-app/types';
import { apiError } from '../../common/api-error';
import { PricesService } from '../prices/prices.service';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;
type Change = (state: FactoryState, now: number, multipliers: PriceMultipliers) => FactoryState;
type BoxDetails = FactoryView['safeDetails'][number];
/** What to do, after a look at the locked factory. `details` are for boxes that come to the safe from the museum. */
type Plan = (tx: Tx, factoryId: string) => Promise<{ change: Change; details?: BoxDetails[] }>;

const NOT_FOUND_CODES = new Set(['LINE_NOT_FOUND', 'MACHINE_NOT_FOUND', 'ORDER_NOT_FOUND', 'NOT_IN_MUSEUM']);
/** A lost answer is asked for again within this time. */
const REPORT_KEEP_MS = 5 * 60_000;
const TRANSACTION = { maxWait: 5_000, timeout: 20_000 };

@Injectable()
export class FactoryService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly history: BeltHistory,
        private readonly prices: PricesService,
    ) {}

    getFactory(userId: string): Promise<FactoryView> {
        return this.prisma.$transaction(
            async (tx) => this.update(tx, await this.lock(tx, userId), (state) => state),
            TRANSACTION,
        );
    }

    upgrade = (userId: string, key: string, request: UpgradeRequest) =>
        this.change(userId, key, (state) => buyUpgrade(state, request));

    addLine = (userId: string, key: string) => this.change(userId, key, buyLine);

    setFilter = (userId: string, key: string, position: number, filter: LineFilter) =>
        this.change(userId, key, (state) => setFilter(state, position, filter));

    buyMachine = (userId: string, key: string, machine: BuyMachineRequest) =>
        this.change(userId, key, (state) => buyMachine(state, machine));

    moveMachine = (userId: string, key: string, { from, to }: MoveMachineRequest) =>
        this.change(userId, key, (state) => moveMachine(state, from, to));

    removeMachine = (userId: string, key: string, place: MachinePlace) =>
        this.change(userId, key, (state) => removeMachine(state, place));

    setCombiner = (userId: string, key: string, { place, settings }: SetCombinerRequest) =>
        this.change(userId, key, (state) => setCombiner(state, place, settings));

    feedCombiner = (userId: string, key: string, { place, part }: FeedCombinerRequest) =>
        this.change(userId, key, (state, now) => feedCombiner(state, place, part, now));

    emptyTray = (userId: string, key: string, { place, part }: FeedCombinerRequest) =>
        this.change(userId, key, (state) => emptyTray(state, place, part));

    feedShelf = (userId: string, key: string, { place, goods }: EmptyShelfRequest) =>
        this.change(userId, key, (state) => packByHand(state, place, goods).state);

    setMachineFilter = (userId: string, key: string, { place, filter }: SetMachineFilterRequest) =>
        this.change(userId, key, (state) => setMachineFilter(state, place, filter));

    emptyShelf = (userId: string, key: string, { place, goods }: EmptyShelfRequest) =>
        this.change(userId, key, (state) => emptyShelf(state, place, goods));

    sell = (userId: string, key: string, request: SaleRequest) =>
        this.change(userId, key, (state, now, multipliers) => sell(state, request, multipliers, now));

    deliverOrder = (userId: string, key: string, id: number) =>
        this.change(userId, key, (state, _now, multipliers) => deliverOrder(state, id, multipliers));

    refuseOrder = (userId: string, key: string, id: number) => this.change(userId, key, (state) => refuseOrder(state, id));

    hangUp = (userId: string, key: string, eventId: number) =>
        this.act(userId, key, async (tx, factoryId) => {
            // A box that has just been caught is not in the table yet.
            await this.update(tx, factoryId, (state) => state);
            const box = await tx.safeItem.findUnique({ where: { factoryId_eventId: { factoryId, eventId } } });
            if (box) await tx.museumItem.create({ data: box });
            return { change: (state) => hangUp(state, eventId) };
        });

    takeDown = (userId: string, key: string, eventId: number) =>
        this.act(userId, key, async (tx, factoryId) => {
            const where = { factoryId_eventId: { factoryId, eventId } };
            const picture = await tx.museumItem.findUnique({ where });
            if (!picture) throw new NotFoundException(apiError('NOT_IN_MUSEUM', 'There is no such picture'));
            await tx.museumItem.delete({ where });
            const { title, url, caughtAt } = picture;
            const item = safeItemSchema.parse({ ...picture, caughtAt: caughtAt.getTime() });
            return { change: (state) => takeDown(state, item), details: [{ eventId, title, url }] };
        });

    private change = (userId: string, key: string, change: Change) => this.act(userId, key, async () => ({ change }));

    /** The one path for every change (docs/spec.md §12). A repeated key gives the stored answer and does nothing. */
    private act(userId: string, idempotencyKey: string, plan: Plan): Promise<FactoryView> {
        return this.prisma.$transaction(async (tx) => {
            const factoryId = await this.lock(tx, userId);
            const done = await tx.actionLog.findUnique({
                where: { factoryId_idempotencyKey: { factoryId, idempotencyKey } },
            });
            if (done) return factoryViewSchema.parse(done.response);

            const { change, details } = await plan(tx, factoryId);
            const view = await this.update(tx, factoryId, change, details);
            await tx.actionLog.create({ data: { factoryId, idempotencyKey, response: view } });
            return view;
        }, TRANSACTION);
    }

    /** From here on nobody else can read or change this factory until the transaction ends. */
    private async lock(tx: Tx, userId: string): Promise<string> {
        const [row] = await tx.$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "Factory" WHERE "userId" = ${userId}::uuid FOR UPDATE`;
        if (!row) throw new NotFoundException(apiError('FACTORY_NOT_FOUND', 'This player has no factory'));
        return row.id;
    }

    private async update(tx: Tx, factoryId: string, change: Change, details: BoxDetails[] = []): Promise<FactoryView> {
        const row = await tx.factory.findUniqueOrThrow({
            where: { id: factoryId },
            include: { ...factoryParts, user: { select: { lastSeenAt: true } } },
        });
        const before = toState(row);
        // Only now, because the lock may have taken a while.
        const now = Date.now();
        const multipliers = await this.prices.getMultipliers(tx);
        const settled = await this.history.settle(tx, before, now);
        const away = wasAway(row.user.lastSeenAt.getTime(), now)
            ? await this.report(tx, settled.catches, multipliers, now)
            : this.keepReport(row.away, now);
        const factory = this.apply(() => change(settled.state, now, multipliers));
        const safeDetails = await this.saveSafe(tx, factoryId, factory, row.safeItems, details);
        await this.save(tx, factoryId, before, factory, away, now);
        return { factory, multipliers, safeDetails, away };
    }

    private async report(
        tx: Tx,
        catches: readonly Catch[],
        multipliers: PriceMultipliers,
        now: number,
    ): Promise<AwayReport | null> {
        const summary = summarizeCatches(catches, multipliers);
        if (!summary) return null;
        const events = await tx.event.findMany({ where: { id: { in: summary.rare.map(({ eventId }) => eventId) } } });
        const titles = new Map(events.map(({ id, title }) => [id, title]));
        const rare = summary.rare.map((box) => ({ ...box, title: titles.get(box.eventId) ?? '' }));
        return { ...summary, rare, until: now };
    }

    private keepReport(stored: unknown, now: number): AwayReport | null {
        const report = awayReportSchema.safeParse(stored);
        return report.success && now - report.data.until < REPORT_KEEP_MS ? report.data : null;
    }

    private apply(change: () => FactoryState): FactoryState {
        try {
            return change();
        } catch (error) {
            if (!(error instanceof GameError)) throw error;
            const Exception = NOT_FOUND_CODES.has(error.code) ? NotFoundException : ConflictException;
            throw new Exception(apiError(error.code, `Not allowed by the rules: ${error.code}`));
        }
    }

    private async save(
        tx: Tx,
        factoryId: string,
        before: FactoryState,
        after: FactoryState,
        away: AwayReport | null,
        now: number,
    ) {
        const { lines, machines, stacks, ...columns } = toRows(after);
        await tx.factory.update({
            where: { id: factoryId },
            data: {
                ...columns,
                version: { increment: 1 },
                away: away ?? Prisma.DbNull,
                user: { update: { lastSeenAt: new Date(now) } },
            },
        });
        for (const line of lines) {
            const { position, ...data } = line;
            await tx.line.upsert({
                where: { factoryId_position: { factoryId, position } },
                create: { ...line, factoryId },
                update: data,
            });
        }
        if (before.stacks !== after.stacks) {
            await tx.stack.deleteMany({ where: { factoryId } });
            await tx.stack.createMany({ data: stacks.map((stack) => ({ ...stack, factoryId })) });
        }
        if (before.machines !== after.machines) {
            await tx.lineMachine.deleteMany({ where: { factoryId } });
            await tx.lineMachine.createMany({ data: machines.map((machine) => ({ ...machine, factoryId })) });
        }
    }

    /** Copies the title and the link of new rare boxes, and drops the ones that were sold or hung in the museum. */
    private async saveSafe(
        tx: Tx,
        factoryId: string,
        { safe }: FactoryState,
        stored: BoxDetails[],
        fromMuseum: BoxDetails[],
    ): Promise<BoxDetails[]> {
        const inTable = new Set(stored.map(({ eventId }) => eventId));
        const known = new Map([...stored, ...fromMuseum].map(({ eventId, title, url }) => [eventId, { eventId, title, url }]));
        const kept = new Set(safe.map(({ eventId }) => eventId));
        const added = safe.filter(({ eventId }) => !inTable.has(eventId));
        if (added.length > 0) {
            const events = await tx.event.findMany({ where: { id: { in: added.map(({ eventId }) => eventId).filter((id) => !known.has(id)) } } });
            for (const { id, title, url } of events) known.set(id, { eventId: id, title, url });
            await tx.safeItem.createMany({
                data: added.map(({ eventId, type, caughtAt }) => {
                    const { title = '', url = '' } = known.get(eventId) ?? {};
                    return { factoryId, eventId, type, title, url, caughtAt: new Date(caughtAt) };
                }),
            });
        }
        if (stored.some(({ eventId }) => !kept.has(eventId))) {
            await tx.safeItem.deleteMany({ where: { factoryId, eventId: { notIn: [...kept] } } });
        }
        return safe.flatMap(({ eventId }) => known.get(eventId) ?? []);
    }
}
