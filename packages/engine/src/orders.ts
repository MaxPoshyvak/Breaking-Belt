import { PRODUCT_TYPES, type FactoryState, type Order, type OrderBook, type OrderItem, type PriceMultipliers, type ProductType, type Stack } from '@my-app/types';
import { ORDERS } from './balance';
import { forecast, forecastSpecial } from './forecast';
import { GameError } from './game-error';
import { BASE_MULTIPLIERS, stackValue, totalValue } from './prices';
import { createRandom } from './random';
import { changeStack, countSlots, isSameStack, truckSlots } from './warehouse';

const MINUTE_MS = 60_000;
const EVERY_MS = ORDERS.everyMinutes * MINUTE_MS;
const LIFE_MS = ORDERS.lifeHours * 60 * MINUTE_MS;

export const hasOrders = ({ lines }: Pick<FactoryState, 'lines'>): boolean => lines.length >= ORDERS.fromLines;

const isSameGoods = (a: OrderItem, b: OrderItem) => a.type === b.type && a.packed === b.packed;

/**
 * Orders up to `now`: old ones leave, and a new one comes at every step of the timetable if there is a place for it.
 * What it asks for follows only from the factory and from the number of the order, so it does not matter how often this
 * is called. The filters and machines can not change inside: `settle` runs before every change.
 */
export const updateOrders = (start: FactoryState, now: number): OrderBook => {
    if (!hasOrders(start)) return start.orders;
    let { open, made } = start.orders;
    let nextAt = start.orders.nextAt || start.settledAt;
    for (; nextAt <= now; nextAt += EVERY_MS) {
        const at = nextAt;
        open = open.filter(({ expiresAt }) => expiresAt > at);
        if (open.length >= ORDERS.maxOpen) continue;
        const order = makeOrder(start, made + 1, at, open);
        if (!order) continue;
        open = [...open, order];
        made += 1;
    }
    return { open: open.filter(({ expiresAt }) => expiresAt > now), nextAt, made };
};

/** Null when the factory makes nothing that could be ordered. */
const makeOrder = (factory: FactoryState, id: number, at: number, open: readonly Order[]): Order | null => {
    const places = truckSlots(factory);
    const random = createRandom(Math.floor(at / 1000) + id * 7919);
    const times = { createdAt: at, expiresAt: at + LIFE_MS };
    const ordered = open.flatMap(({ items }) => items);

    const wanted = id % ORDERS.specialEvery === 0 ? pickSpecial(factory, ordered, random) : null;
    if (wanted) return { id, kind: 'special', items: [{ ...wanted, count: Math.min(wanted.count, places) }], ...times };

    const usual = forecast(factory);
    // Three orders for the same thing are boring. If there is nothing else, they are still better than none.
    const pick = (offers: readonly OrderItem[]) => {
        const fresh = offers.filter((offer) => !ordered.some((item) => isSameGoods(item, offer)));
        return pickDear(fresh.length > 0 ? fresh : offers, places, random());
    };
    const first = pick(usual);
    if (!first) return null;
    const second = random() < 0.5 ? pick(usual.filter((offer) => offer !== first)) : undefined;
    // Half of the truck for each, or more when the other one is rare.
    const half = Math.floor(places / 2);
    const secondCount = second ? Math.min(second.count, Math.max(half, places - first.count)) : 0;
    const items = [{ ...first, count: Math.min(first.count, places - secondCount) }];
    if (second) items.push({ ...second, count: secondCount });
    return { id, kind: 'usual', items, ...times };
};

/** Any product that needs a change, but first one that nobody waits for yet. */
const pickSpecial = (factory: FactoryState, ordered: readonly OrderItem[], random: () => number): OrderItem | null => {
    if (!factory.machines.some(({ kind }) => kind === 'combiner')) return null;
    const isOrdered = (product: ProductType) => ordered.some(({ type }) => type === product);
    const inTurn = PRODUCT_TYPES.map((product) => ({ product, turn: random() + (isOrdered(product) ? 1 : 0) }));
    // One by one, because each answer takes a while.
    for (const { product } of inTurn.sort((a, b) => a.turn - b.turn)) {
        const found = forecastSpecial(factory, product);
        if (found) return found;
    }
    return null;
};

/** The more a full truck of it costs, the more often it is asked for: an order for a few small edits is not worth a look. */
const pickDear = (offers: readonly OrderItem[], places: number, roll: number): OrderItem | undefined => {
    const values = offers.map((offer) =>
        stackValue({ ...offer, scanned: false, count: Math.min(offer.count, places) }, BASE_MULTIPLIERS, 'truck'),
    );
    let left = roll * values.reduce((sum, value) => sum + value, 0);
    return offers.find((_, index) => (left -= values[index]!) < 0) ?? offers.at(-1);
};

/** What the warehouse already has for an order. Scanned things go first: the buyer pays more for them. */
export const stacksForOrder = (stacks: readonly Stack[], { items }: Pick<Order, 'items'>): Stack[] =>
    items.flatMap(({ type, packed, count }) => {
        let left = count;
        return [true, false].flatMap((scanned) => {
            const inStock = stacks.find((stack) => isSameStack(stack, { type, scanned, packed }))?.count ?? 0;
            const taken = Math.min(left, inStock);
            left -= taken;
            return taken > 0 ? [{ type, scanned, packed, count: taken }] : [];
        });
    });

const takeAway = (stacks: readonly Stack[], taken: readonly Stack[]): Stack[] =>
    taken.reduce((rest, stack) => changeStack(rest, { ...stack, count: -stack.count }), [...stacks]);

/** The warehouse without the goods that wait for the open orders. */
export const withoutOrdered = ({ stacks, orders }: Pick<FactoryState, 'stacks' | 'orders'>): Stack[] =>
    orders.open.reduce((rest, order) => takeAway(rest, stacksForOrder(rest, order)), [...stacks]);

export const isOrderReady = ({ stacks }: Pick<FactoryState, 'stacks'>, order: Order): boolean =>
    countSlots(stacksForOrder(stacks, order)) === order.items.reduce((sum, { count }) => sum + count, 0);

/** What the order pays now. The goods that are still missing count as plain ones. */
export const orderValue = ({ stacks }: Pick<FactoryState, 'stacks'>, order: Order, multipliers: PriceMultipliers): number => {
    const ready = stacksForOrder(stacks, order);
    const missing = order.items.flatMap(({ type, packed, count }) => {
        const has = countSlots(ready.filter((stack) => stack.type === type && stack.packed === packed));
        return has < count ? [{ type, packed, scanned: false, count: count - has }] : [];
    });
    return totalValue([...ready, ...missing].reduce(changeStack, [] as Stack[]), multipliers, order.kind);
};

const findOrder = ({ orders }: FactoryState, id: number): Order => {
    const order = orders.open.find((one) => one.id === id);
    if (!order) throw new GameError('ORDER_NOT_FOUND');
    return order;
};

const closeOrder = (state: FactoryState, order: Order): FactoryState => ({
    ...state,
    orders: { ...state.orders, open: state.orders.open.filter((one) => one !== order) },
});

/** The second truck takes the whole order at once. The first truck does not notice. */
export const deliverOrder = (state: FactoryState, id: number, multipliers: PriceMultipliers): FactoryState => {
    const order = findOrder(state, id);
    if (!isOrderReady(state, order)) throw new GameError('NOT_ENOUGH_STOCK');
    return {
        ...closeOrder(state, order),
        moneyCents: state.moneyCents + orderValue(state, order, multipliers),
        stacks: takeAway(state.stacks, stacksForOrder(state.stacks, order)),
    };
};

/** Costs nothing. The next order still comes by the timetable. */
export const refuseOrder = (state: FactoryState, id: number): FactoryState => closeOrder(state, findOrder(state, id));
