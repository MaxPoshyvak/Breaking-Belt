'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
    bestFlip,
    isProduct,
    nextMachineCost,
    partProblems,
    partsOf,
    partsValue,
    placesOf,
    recipeOf,
    stackValue,
    type PartProblem,
} from '@my-app/engine';
import {
    combinerSettingsSchema,
    PRODUCT_TYPES,
    type Combiner,
    type CombinerSettings,
    type MachinePlace,
    type ProductType,
} from '@my-app/types';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { GoodsIcon } from '@/entities/belt-event';
import { BuyButton, useGoodsName } from '@/entities/factory';
import { useMoney } from '@/shared/hooks/useMoney';
import { Button } from '@/shared/ui/Button';
import { combinerPlaces } from '../model/combiner-places';
import type { MachineProps } from '../model/dialog-props';
import { FactoryPlan } from './FactoryPlan';
import { TwoStepPlan } from './TwoStepPlan';

interface Props extends MachineProps {
    /** Null when it is not bought yet. */
    combiner: Combiner | null;
}

/** A new combiner starts with the recipe that the lines are closest to. */
const startSettings = (factory: Props['factory'], place: MachinePlace): CombinerSettings => {
    const [recipe] = sortRecipes(factory, place);
    return { recipe: recipe!, isFlipped: bestFlip(factory, { ...place, recipe: recipe! }), leavesSurplus: false };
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

/** Which two lines, which recipe, and what each line has to bring. */
export const CombinerForm = ({ combiner, factory: whole, multipliers, place: pressed, actions, onOpenLine, onClose }: Props) => {
    const t = useTranslations('combiner');
    const tMachine = useTranslations('machine');
    const nameOf = useGoodsName();
    const money = useMoney();
    const id = useId();
    const factory = without(whole, combiner);
    const choices = combiner ? [] : combinerPlaces(factory, pressed);
    const [place, setPlace] = useState<MachinePlace>(() =>
        combiner ? { line: combiner.line, slot: combiner.slot } : (choices.find(({ isFree }) => isFree) ?? choices[0]!).place,
    );
    // The order is kept while the window is open, so the cards do not jump.
    const [order] = useState(() => sortRecipes(factory, place));
    const { control, setValue, handleSubmit, reset } = useForm<CombinerSettings>({
        resolver: zodResolver(combinerSettingsSchema),
        defaultValues: combiner
            ? { recipe: combiner.recipe, isFlipped: combiner.isFlipped, leavesSurplus: combiner.leavesSurplus }
            : startSettings(factory, place),
    });
    const [recipe, isFlipped, leavesSurplus] = useWatch({ control, name: ['recipe', 'isFlipped', 'leavesSurplus'] });

    const chosen = { ...place, recipe, isFlipped };
    const problems = partProblems(factory, chosen);
    const cost = nextMachineCost(factory, 'combiner');
    const isNew =
        !combiner || combiner.recipe !== recipe || combiner.isFlipped !== isFlipped || combiner.leavesSurplus !== leavesSurplus;
    const inTrays = combiner && combiner.recipe !== recipe ? combiner.trays[0] + combiner.trays[1] : 0;

    const pickPlace = (next: MachinePlace) => {
        setPlace(next);
        reset({ ...startSettings(factory, next), leavesSurplus });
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

    const explain = ({ type, line, reason }: PartProblem): string => {
        const name = nameOf({ type });
        if (reason === 'filter') return t('problem.filter', { line, name });
        if (reason === 'packer' || reason === 'scanner') return t(`problem.${reason}`, { line, name });
        if (line === 1) return t('problem.firstLine', { name });
        // The first of two combiners in a row.
        const first = t('problem.combiner', { name, upper: line - 1, line });
        return place.slot === 1 ? `${first} ${t('problem.moveRight')}` : first;
    };

    return (
        <form className="flex flex-col gap-4" onSubmit={save}>
            {choices.length > 0 && (
                <div role="group" aria-labelledby={`${id}-place`} className="flex flex-col gap-2">
                    <h3 id={`${id}-place`} className="font-semibold">
                        {t('whichLine', { line: pressed.line })}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {choices.map(({ neighbour, place: to, isFree }) => (
                            <Button
                                key={neighbour}
                                aria-pressed={place.line === to.line}
                                disabled={!isFree}
                                title={isFree ? undefined : t('taken')}
                                onClick={() => pickPlace(to)}
                            >
                                {t(neighbour < pressed.line ? 'withUpper' : 'withLower', { line: neighbour })}
                            </Button>
                        ))}
                    </div>
                </div>
            )}
            <FactoryPlan factory={factory} marked={placesOf({ kind: 'combiner', ...place })} />

            <div role="group" aria-labelledby={`${id}-recipe`} className="flex flex-col gap-2">
                <h3 id={`${id}-recipe`} className="font-semibold">
                    {t('recipe')}
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                    {order.map((product) => {
                        const missing = problemsOf(factory, place, product).length;
                        return (
                            <Button
                                key={product}
                                aria-pressed={recipe === product}
                                className="flex flex-col items-start gap-1 px-3 py-2 text-left"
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
                                <span className={`text-sm font-normal ${missing === 0 ? 'text-done' : 'text-rivet'}`}>
                                    {missing === 0 ? t('ready') : t('missing', { count: missing })}
                                </span>
                            </Button>
                        );
                    })}
                </div>
            </div>

            <div className="flex flex-col gap-2">
                {problems.some(({ reason }) => reason === 'combiner') && <TwoStepPlan product={recipe} />}
                <h3 className="mt-1 font-semibold">{t('parts')}</h3>
                <ul className="flex flex-col gap-2">
                    {partsOf(chosen)
                        .toSorted((a, b) => a.line - b.line)
                        .map(({ type, count, line }) => {
                            const problem = problems.find((one) => one.type === type);
                            return (
                                <li key={type} className="flex items-start gap-3">
                                    <GoodsIcon type={type} />
                                    <div>
                                        <p>{t(isProduct(type) ? 'fromCombiner' : 'fromLine', { line, count, name: nameOf({ type }) })}</p>
                                        <p className={`text-sm ${problem ? 'text-money' : 'text-done'}`}>
                                            {problem ? explain(problem) : t(isProduct(type) ? 'isMade' : 'isCaught')}
                                        </p>
                                        {combiner && problem?.reason === 'filter' && (
                                            <Button className="mt-1" onClick={() => onOpenLine(line)}>
                                                {t('openLine', { line })}
                                            </Button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                </ul>
                <p className="text-sm">{t('leaves', { line: place.line + 1 })}</p>
                <Button className="self-start" onClick={() => setValue('isFlipped', !isFlipped)}>
                    {t('swap')}
                </Button>
            </div>

            <div role="group" aria-labelledby={`${id}-surplus`} className="flex flex-col gap-2">
                <h3 id={`${id}-surplus`} className="font-semibold">
                    {t('surplus')}
                </h3>
                <div className="flex flex-wrap gap-2">
                    {[false, true].map((leaves) => (
                        <Button key={String(leaves)} aria-pressed={leavesSurplus === leaves} onClick={() => setValue('leavesSurplus', leaves)}>
                            {t(leaves ? 'leave' : 'pass')}
                        </Button>
                    ))}
                </div>
                <p className="text-sm">{t(leavesSurplus ? 'leaveText' : 'passText')}</p>
            </div>

            {inTrays > 0 && <p className="text-sm">{t('traysOut', { count: inTrays })}</p>}
            <div className="self-end">
                {combiner ? (
                    <Button type="submit" disabled={!isNew || actions.isPending}>
                        {t('apply')}
                    </Button>
                ) : (
                    <BuyButton cost={cost} isPending={actions.isPending} onBuy={() => void save()} label={tMachine('combiner')} />
                )}
            </div>
        </form>
    );
};
