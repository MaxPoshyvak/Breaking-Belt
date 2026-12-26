'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
    bestFlip,
    COMBINER,
    isProduct,
    isSameStack,
    keywordsOf,
    nextMachineCost,
    outputLine,
    partProblems,
    partsOf,
    partsValue,
    recipeOf,
    stackValue,
    type PartProblem,
} from '@my-app/engine';
import {
    combinerSettingsSchema,
    PRODUCT_TYPES,
    type Combiner,
    type CombinerSettings,
    type CombinerSettingsInput,
    type MachinePlace,
    type ProductType,
} from '@my-app/types';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { GoodsIcon } from '@/entities/belt-event';
import { BuyButton, useGoodsName } from '@/entities/factory';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { DialogFooter } from '@/shared/ui/DialogFooter';
import { ErrorText } from '@/shared/ui/ErrorText';
import { Note } from '@/shared/ui/Note';
import { PixelIcon } from '@/shared/ui/PixelIcon';
import { combinerPlaces } from '../model/combiner-places';
import { useMachineText } from '../hooks/useMachineText';
import type { MachineProps } from '../model/dialog-props';
import { MachineActions } from './MachineActions';
import { MachineStops } from './MachineStops';
import { MachineStore } from './MachineStore';
import { MachineStores } from './MachineStores';
import { StoreActions } from './StoreActions';
import { TwoStepPlan } from './TwoStepPlan';

interface Props extends MachineProps {
    /** Null when it is not bought yet. */
    combiner: Combiner | null;
    /** From a new combiner back to the other machines. */
    onBack: () => void;
}

/** A new combiner starts with the recipe that the lines are closest to. */
const startSettings = (factory: Props['factory'], place: MachinePlace): CombinerSettings => {
    const [recipe] = sortRecipes(factory, place);
    return { recipe: recipe!, isFlipped: bestFlip(factory, { ...place, recipe: recipe! }), isOutputUp: false };
};

/** The machines without this one: it can not be in its own way. */
const without = (factory: Props['factory'], combiner: Combiner | null): Props['factory'] => ({
    ...factory,
    machines: factory.machines.filter((one) => one !== combiner),
});

const problemsOf = (factory: Props['factory'], place: MachinePlace, recipe: ProductType) =>
    partProblems(factory, { ...place, recipe, isFlipped: bestFlip(factory, { ...place, recipe }) });

/** What the lines can already make goes first. */
const sortRecipes = (factory: Props['factory'], place: MachinePlace): ProductType[] => {
    const missing = new Map(PRODUCT_TYPES.map((recipe) => [recipe, problemsOf(factory, place, recipe).length]));
    return [...PRODUCT_TYPES].sort((a, b) => missing.get(a)! - missing.get(b)!);
};

/** The number of a line, as on its sign. */
const LineBadge = ({ line }: { line: number }) => (
    <span className="plate shrink-0 px-2.5 py-1 text-sm font-semibold whitespace-nowrap">{useTranslations('line')('title', { position: line })}</span>
);

/** On the left the machine itself: what lies in it and what each line brings. On the right what it can make. */
export const CombinerForm = ({ combiner, onBack, ...props }: Props) => {
    const { factory: whole, multipliers, place: pressed, actions, onOpenLine, onClose } = props;
    const t = useTranslations('combiner');
    const tMachine = useTranslations('machine');
    const nameOf = useGoodsName();
    const { textOf } = useMachineText();
    const money = useMoney();
    const format = useFormatter();
    const id = useId();
    const factory = without(whole, combiner);
    const choices = combiner ? [] : combinerPlaces(factory, pressed);
    const [place, setPlace] = useState<MachinePlace>(() =>
        combiner ? { line: combiner.line, slot: combiner.slot } : (choices.find(({ isFree }) => isFree) ?? choices[0]!).place,
    );
    // The order is kept while the window is open, so the cards do not jump.
    const [order] = useState(() => sortRecipes(factory, place));
    const { control, setValue, handleSubmit, reset } = useForm<CombinerSettingsInput, unknown, CombinerSettings>({
        resolver: zodResolver(combinerSettingsSchema),
        defaultValues: combiner
            ? { recipe: combiner.recipe, isFlipped: combiner.isFlipped, isOutputUp: combiner.isOutputUp }
            : startSettings(factory, place),
    });
    const [recipe, isFlipped, isOutputUp] = useWatch({ control, name: ['recipe', 'isFlipped', 'isOutputUp'] });

    const chosen = { ...place, recipe, isFlipped };
    const problems = partProblems(factory, chosen);
    const cost = nextMachineCost(factory, 'combiner');
    const isNew = !combiner || combiner.recipe !== recipe || combiner.isFlipped !== isFlipped || combiner.isOutputUp !== isOutputUp;
    const inTrays = combiner && combiner.recipe !== recipe ? combiner.trays[0] + combiner.trays[1] : 0;

    const pickPlace = (next: MachinePlace) => {
        setPlace(next);
        reset(startSettings(factory, next));
    };
    const pickRecipe = (next: ProductType) => {
        setValue('recipe', next);
        setValue('isFlipped', bestFlip(factory, { ...place, recipe: next }));
    };
    const save = handleSubmit((settings) =>
        combiner
            ? actions.setCombiner(place, settings, onClose)
            : actions.place({ kind: 'combiner', ...place, ...settings }, onClose),
    );

    /** With words in its filter the arm lets most of these boxes go by. */
    const wordsOf = (line: number) => {
        const filter = factory.lines.find(({ position }) => position === line)?.filter;
        return filter ? keywordsOf(filter) : [];
    };
    const explain = ({ type, line, reason }: PartProblem): string => {
        const name = nameOf({ type });
        if (reason === 'filter') return t('problem.filter', { line, name });
        if (reason === 'packer' || reason === 'scanner') return t(`problem.${reason}`, { line, name });
        if (reason === 'output') return t('problem.output', { line });
        if (line === 1) return t('problem.firstLine', { name });
        // The first of two combiners in a row.
        const first = t('problem.combiner', { name, upper: line - 1, line });
        return place.slot === 1 ? `${first} ${t('problem.moveRight')}` : first;
    };

    return (
        <form className="flex flex-col gap-3" onSubmit={save}>
            <p>{textOf('combiner')}</p>
            {combiner && <MachineStops machine={combiner} factory={whole} />}
            <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[28rem_minmax(0,1fr)]">
                <div className="flex min-w-0 flex-col gap-3">
                    {combiner && (
                        <Card title={tMachine('store')}>
                            <MachineStores>
                                {partsOf(combiner)
                                    .map((part, index) => ({ ...part, index: index === 0 ? (0 as const) : (1 as const) }))
                                    .toSorted((a, b) => a.line - b.line)
                                    .map(({ type, count, index }) => {
                                        const inside = combiner.trays[index];
                                        const stock = whole.stacks.find((one) => isSameStack(one, { type, scanned: false, packed: false }))?.count ?? 0;
                                        return (
                                            <MachineStore
                                                key={type}
                                                type={type}
                                                count={inside}
                                                places={COMBINER.trayPlaces}
                                                action={
                                                    <StoreActions
                                                        type={type}
                                                        canAdd={!actions.isPending && stock > 0 && inside < COMBINER.trayPlaces}
                                                        canTake={!actions.isPending && inside > 0}
                                                        onAdd={() => actions.feed(place, index)}
                                                        onTake={() => actions.emptyTray(place, index)}
                                                    />
                                                }
                                            >
                                                <span className="block">{t('perProduct', { count })}</span>
                                                <span className="block text-rivet">{tMachine('inWarehouse', { count: stock })}</span>
                                            </MachineStore>
                                        );
                                    })}
                            </MachineStores>
                            <p className="text-sm text-rivet">{t('surplus', { percent: COMBINER.keptPercent })}</p>
                        </Card>
                    )}
                    {choices.length > 0 && (
                        <Card title={t('whichLine', { line: pressed.line })} titleId={`${id}-place`}>
                            <div role="group" aria-labelledby={`${id}-place`} className="flex flex-wrap gap-2">
                                {choices.map(({ neighbour, place: to, isFree }) => (
                                    <Button
                                        key={neighbour}
                                        aria-pressed={place.line === to.line}
                                        disabled={!isFree}
                                        title={isFree ? undefined : t('taken')}
                                        className="tile"
                                        onClick={() => pickPlace(to)}
                                    >
                                        {t(neighbour < pressed.line ? 'withUpper' : 'withLower', { line: neighbour })}
                                    </Button>
                                ))}
                            </div>
                        </Card>
                    )}
                    <Card
                        title={t('parts')}
                        aside={
                            <Button icon="swap" className="px-3 text-sm" onClick={() => setValue('isFlipped', !isFlipped)}>
                                {t('swap')}
                            </Button>
                        }
                    >
                        <ul className="flex flex-col gap-3">
                            {partsOf(chosen)
                                .toSorted((a, b) => a.line - b.line)
                                .map(({ type, count, line }) => {
                                    const problem = problems.find((one) => one.type === type);
                                    const words = isProduct(type) ? [] : wordsOf(line);
                                    return (
                                        <li key={type} className="flex items-start gap-3">
                                            <LineBadge line={line} />
                                            <GoodsIcon type={type} />
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold">{t('part', { count, name: nameOf({ type }) })}</p>
                                                <Note kind={problem || words.length > 0 ? 'warning' : 'done'} className="text-sm">
                                                    {problem && explain(problem)}
                                                    {!problem && words.length > 0 && t('isCaughtByWords', { words: format.list(words) })}
                                                    {!problem && words.length === 0 && t(isProduct(type) ? 'isMade' : 'isCaught')}
                                                </Note>
                                                {combiner && (problem ? problem.reason === 'filter' : words.length > 0) && (
                                                    <Button className="mt-1.5 px-3 text-sm" onClick={() => onOpenLine(line)}>
                                                        {t('openLine', { line })}
                                                    </Button>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            <li className="flex items-start gap-3 border-t-u border-steel-light pt-3">
                                <GoodsIcon type={recipe} />
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold">{nameOf({ type: recipe })}</p>
                                    <p id={`${id}-output`} className="mb-2 text-sm">
                                        {t('leaves')}
                                    </p>
                                    <div role="group" aria-labelledby={`${id}-output`} className="flex flex-wrap gap-2">
                                        {[true, false].map((isUp) => (
                                            <Button
                                                key={String(isUp)}
                                                icon={isUp ? 'up' : 'down'}
                                                aria-pressed={isOutputUp === isUp}
                                                className="tile px-3 text-sm"
                                                onClick={() => setValue('isOutputUp', isUp)}
                                            >
                                                {t('outputLine', { line: outputLine({ line: place.line, isOutputUp: isUp }) })}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            </li>
                        </ul>
                    </Card>
                    {problems.some(({ reason }) => reason === 'combiner') && <TwoStepPlan product={recipe} />}
                </div>

                <Card title={t('recipe')} titleId={`${id}-recipe`}>
                    <div role="group" aria-labelledby={`${id}-recipe`} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {order.map((product) => {
                            const missing = problemsOf(factory, place, product).length;
                            return (
                                <Button
                                    key={product}
                                    aria-pressed={recipe === product}
                                    className="tile flex flex-col items-start gap-0.5 px-3 py-2 text-left"
                                    onClick={() => pickRecipe(product)}
                                >
                                    <span className="flex w-full items-center gap-1.5">
                                        {recipeOf(product).parts.map(({ type, count }, index) => (
                                            <span key={type} className="flex items-center gap-1 text-cream">
                                                {index > 0 && <span className="mx-0.5 text-rivet">+</span>}
                                                <span>{count}</span>
                                                <span className="sr-only">{nameOf({ type })}</span>
                                                <GoodsIcon type={type} />
                                            </span>
                                        ))}
                                        <span className="mx-1 text-rivet">=</span>
                                        <GoodsIcon type={product} />
                                    </span>
                                    <span>{nameOf({ type: product })}</span>
                                    <span className="text-sm font-normal text-cream">
                                        {t('price', {
                                            parts: money(partsValue(product, multipliers)),
                                            price: money(
                                                stackValue({ type: product, scanned: false, packed: false, count: 1 }, multipliers, 'truck'),
                                            ),
                                        })}
                                    </span>
                                    <span className={`flex items-center gap-1.5 text-sm font-normal ${missing === 0 ? 'text-done' : 'text-rivet'}`}>
                                        {missing === 0 && <PixelIcon name="done" className="size-3.25" />}
                                        {missing === 0 ? t('ready') : t('missing', { count: missing })}
                                    </span>
                                </Button>
                            );
                        })}
                    </div>
                </Card>
            </div>

            <DialogFooter>
                {inTrays > 0 && <p className="text-sm">{t('traysOut', { count: inTrays })}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    {combiner ? (
                        <>
                            <MachineActions {...props} machine={combiner} />
                            <Button type="submit" className="ml-auto py-2.5 text-money low:py-1.5 max-sm:w-full" disabled={!isNew || actions.isPending}>
                                {t('apply')}
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button onClick={onBack}>{tMachine('back')}</Button>
                            <BuyButton cost={cost} isPending={actions.isPending} onBuy={() => void save()} label={tMachine('combiner')} isRow />
                        </>
                    )}
                </div>
                <ErrorText code={actions.errorCode} />
            </DialogFooter>
        </form>
    );
};
