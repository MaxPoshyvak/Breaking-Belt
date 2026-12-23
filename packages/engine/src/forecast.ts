import { filterTypeSchema, type Combiner, type EventType, type FactoryLine, type FactoryState, type FilterType, type LineFilter, type OrderItem, type ProductType } from '@my-app/types';
import { EXPECTED_PER_DAY, ORDERS, WAREHOUSE } from './balance';
import { SLOT_MS } from './belt';
import { keywordsOf, sourceOf, typesOf } from './filter';
import { bestFlip, isProduct, partProblems, partsOf, recipeOf } from './machines';
import { createRandom } from './random';
import { LONGEST_DELAY_MS, settleBelt, type SettleBox, type SettleBoxes } from './settle';
import type { Goods } from './travel';

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
/** Long enough for the types that come once in half an hour. */
const TRIAL_MS = 2 * 60 * MINUTE_MS;
/** The warehouse is emptied this often, so it never stops the trial. */
const SALE_MS = 5 * MINUTE_MS;
const BELT_SEED = 2026;

/** A belt of an ordinary day: every type comes as often as expected, and small edits take the free places. */
const makeOrdinaryBelt = (): SettleBoxes => {
    const slots = TRIAL_MS / SLOT_MS;
    const others = (['big_edit', 'new_article', 'hot_topic', 'ai_news', 'earthquake'] as const).flatMap((type) =>
        Array.from({ length: Math.round((EXPECTED_PER_DAY[type] * TRIAL_MS) / DAY_MS) }, (): EventType => type),
    );
    const types: EventType[] = [...others, ...Array.from({ length: slots - others.length }, () => 'edit' as const)];
    const random = createRandom(BELT_SEED);
    for (let last = types.length - 1; last > 0; last--) {
        const other = Math.floor(random() * (last + 1));
        [types[last], types[other]] = [types[other]!, types[last]!];
    }
    return new Map(types.map((type, index): [number, SettleBox] => [index * SLOT_MS, { type, eventId: index + 1 }]));
};
let ordinaryBelt: SettleBoxes | null = null;

/** Factories change rarely and a long absence asks about the same one again and again, so the last answers are kept. */
const KEPT_ANSWERS = 50;
const answers = new Map<string, OrderItem[]>();

const NO_MATCHES = new Map<number, ReadonlySet<number>>();

/**
 * What the factory puts into the warehouse in `ORDERS.workMinutes` on an ordinary day, with the filters and machines it
 * has now. It really runs the factory for a few hours, so it can not disagree with the rules. Nobody knows how often a
 * keyword comes, so a line with keywords counts as empty.
 */
export const forecast = (factory: FactoryState): OrderItem[] => {
    const idle = {
        lines: factory.lines.map((line) => ({ ...line, armReadyAt: 0, packBuffer: {} })),
        machines: factory.machines.map((machine) => {
            if (machine.kind === 'scanner') return { ...machine, readyAt: 0 };
            return machine.kind === 'combiner' ? { ...machine, trays: [0, 0] } : machine;
        }),
    } satisfies Partial<FactoryState>;
    const key = JSON.stringify(idle);
    let answer = answers.get(key);
    if (!answer) {
        answer = tryOut({ ...factory, ...idle, warehouseLevel: WAREHOUSE.slots.length, settledAt: 0, takenSlots: [] });
        if (answers.size >= KEPT_ANSWERS) answers.clear();
        answers.set(key, answer);
    }
    return answer;
};

const tryOut = (start: FactoryState): OrderItem[] => {
    ordinaryBelt ??= makeOrdinaryBelt();
    let state = start;
    const made = new Map<string, Pick<Goods, 'type' | 'packed'> & { count: number }>();
    for (let until = SALE_MS; until < TRIAL_MS + LONGEST_DELAY_MS + SALE_MS; until += SALE_MS) {
        state = settleBelt({ ...state, stacks: [] }, ordinaryBelt, NO_MATCHES, until).state;
        for (const { type, packed, count } of state.stacks) {
            const key = `${type}:${packed}`;
            made.set(key, { type, packed, count: count + (made.get(key)?.count ?? 0) });
        }
    }
    return [...made.values()]
        .map((goods) => ({ ...goods, count: Math.round((goods.count * ORDERS.workMinutes * MINUTE_MS) / TRIAL_MS) }))
        .filter(({ count }) => count > 0);
};

/** A filter of this line that lets all these types through, or null when its level is too low. */
const filterFor = ({ filter, filterLevel }: FactoryLine, types: readonly FilterType[]): LineFilter | null => {
    const now = typesOf(filter);
    if (keywordsOf(filter).length === 0 && types.every((type) => now.includes(type))) return filter;
    const [first] = types;
    if (!first) return filter;
    if (types.length === 1 && filterLevel >= 2) return { kind: 'type', type: first };
    if (filterLevel >= 3) return { kind: 'custom', types: [...types], keywords: [] };
    const source = sourceOf(first);
    return types.every((type) => sourceOf(type) === source) ? { kind: 'source', source } : null;
};

/** The factory with the filters that these combiners need. Null when the player can not set them. */
const withFiltersFor = (factory: FactoryState, combiners: readonly Combiner[]): FactoryState | null => {
    const parts = combiners.flatMap(partsOf);
    const lines: FactoryLine[] = [];
    for (const line of factory.lines) {
        const types = parts.flatMap(({ type, line: on }) => {
            const caught = filterTypeSchema.safeParse(type);
            return on === line.position && caught.success ? [caught.data] : [];
        });
        const filter = filterFor(line, [...new Set(types)]);
        if (!filter) return null;
        lines.push({ ...line, filter });
    }
    return { ...factory, lines };
};

/** Every way to make a product by changing only recipes and filters: the machines stay where they are. */
const waysToMake = (factory: FactoryState, product: ProductType): FactoryState[] => {
    const combiners = factory.machines.filter((machine) => machine.kind === 'combiner');
    const inner = recipeOf(product).parts.map(({ type }) => type).find(isProduct);
    return combiners.flatMap((last) => {
        // A product of a product needs another combiner before this one.
        const helpers = inner ? combiners.filter((one) => one !== last && one.slot < last.slot) : [null];
        return helpers.flatMap((helper) => {
            const machines = factory.machines.map((machine) => {
                if (machine.kind !== 'combiner') return machine;
                if (machine === last) return { ...machine, recipe: product };
                return machine === helper && inner ? { ...machine, recipe: inner } : machine;
            });
            const changed = [last, helper].flatMap((one) => (one ? [factory.machines.indexOf(one)] : []));
            // The sides are chosen by the place of the machines. The filters follow them.
            return [false, true].flatMap((isFlipped) => {
                const turned = machines.map((machine, index) =>
                    machine.kind === 'combiner' && changed.includes(index)
                        ? { ...machine, isFlipped: machine.recipe === product ? isFlipped : bestFlip({ ...factory, machines }, machine) }
                        : machine,
                );
                const used = turned.filter((machine, index): machine is Combiner => machine.kind === 'combiner' && changed.includes(index));
                const ready = withFiltersFor({ ...factory, machines: turned }, used);
                return ready && used.every((one) => partProblems(ready, one).length === 0) ? [ready] : [];
            });
        });
    });
};

/**
 * How much of a product comes out after a change of recipes or filters. Null when the factory makes it already, or when
 * no such change is enough.
 */
export const forecastSpecial = (factory: FactoryState, product: ProductType): OrderItem | null => {
    if (forecast(factory).some(({ type }) => type === product)) return null;
    const [best] = waysToMake(factory, product)
        .flatMap((way) => forecast(way).filter(({ type }) => type === product))
        .sort((a, b) => b.count - a.count);
    return best ?? null;
};
