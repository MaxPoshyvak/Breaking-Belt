'use client';

import type { MachinePlace } from '@my-app/types';
import { useTranslations } from 'next-intl';
import type { FocusEvent } from 'react';
import { SIGN_HEIGHT } from '@/shared/lib/pixi/pixel-art';
import { Plate } from '@/shared/ui/Plate';
import type { SceneModel, SceneTarget } from '../lib/createFactoryScene';
import { ARM_BASE, LINE_GAP, lineY, MACHINE, newLineY, SIGN, type FactoryLayout } from '../lib/layout';
import { sceneArea } from './scene-area';

interface Props {
    model: SceneModel;
    layout: FactoryLayout;
    /** Small things take a tap next to them too. */
    isPhone: boolean;
    onOpenLine: (position: number) => void;
    onOpenPlace: (place: MachinePlace) => void;
    onOpenNewLine: () => void;
    /** The picture shows which thing is under the mouse or in focus. */
    onActive: (target: SceneTarget | null) => void;
}

const STYLE = 'absolute cursor-pointer outline-none';

/** Real buttons over the parts of the picture that can be pressed, so the keyboard reaches them too. */
export const SceneButtons = ({ model, layout, isPhone, onOpenLine, onOpenPlace, onOpenNewLine, onActive }: Props) => {
    const t = useTranslations('scene');
    const tProduct = useTranslations('product');
    const { machineX, signWidth } = layout;
    const aroundSign = isPhone ? 14 : 0;
    const highlight = (target: SceneTarget) => ({
        onPointerEnter: () => onActive(target),
        onPointerLeave: () => onActive(null),
        onFocus: (event: FocusEvent) => event.currentTarget.matches(':focus-visible') && onActive(target),
        onBlur: () => onActive(null),
    });
    return (
        <>
            {model.lines.map(({ position, label, stopLabel, stopReason, slots }) => {
                const y = lineY(position);
                return (
                    <div key={position}>
                        <button
                            type="button"
                            aria-label={t('line', { position, filter: label })}
                            aria-haspopup="dialog"
                            className={STYLE}
                            style={sceneArea(ARM_BASE.left, y + ARM_BASE.top, 105, SIGN.top - ARM_BASE.top + 16)}
                            {...highlight({ kind: 'line', position })}
                            onClick={() => onOpenLine(position)}
                        />
                        {stopLabel !== null && (
                            <div className="group absolute z-1" style={sceneArea(SIGN.left, y + SIGN.top + SIGN_HEIGHT, signWidth, SIGN_HEIGHT)}>
                                <button
                                    type="button"
                                    aria-label={`${stopLabel}. ${stopReason}`}
                                    aria-haspopup="dialog"
                                    className="block size-full cursor-pointer outline-none"
                                    {...highlight({ kind: 'line', position })}
                                    onClick={() => onOpenLine(position)}
                                />
                                {/* Above the sign: under the last line there may be no room. No wider than the sign, so the machines stay in sight. */}
                                <div
                                    aria-hidden
                                    className="pointer-events-none absolute inset-x-0 bottom-full hidden group-hover:block group-has-focus-visible:block"
                                >
                                    <Plate className="px-3 py-2 text-sm">{stopReason}</Plate>
                                </div>
                            </div>
                        )}
                        {slots.map((machine, index) => {
                            const slot = index + 1;
                            const isCombiner = machine?.kind === 'combiner';
                            // One tall button for both lines.
                            if (isCombiner && machine.isLower) return null;
                            return (
                                <button
                                    key={slot}
                                    type="button"
                                    aria-label={
                                        isCombiner
                                            ? t('combinerSlot', { position, lower: position + 1, slot, product: tProduct(machine.product) })
                                            : t(machine ? `${machine.kind}Slot` : 'emptySlot', { position, slot })
                                    }
                                    aria-haspopup="dialog"
                                    className={STYLE}
                                    style={sceneArea(machineX(slot), y + MACHINE.top, MACHINE.width, MACHINE.height + (isCombiner ? LINE_GAP : 0))}
                                    {...highlight({ kind: 'slot', position, slot })}
                                    onClick={() => onOpenPlace({ line: position, slot })}
                                />
                            );
                        })}
                    </div>
                );
            })}
            {model.lines.length > 0 && model.newLineLabel !== null && (
                <button
                    type="button"
                    aria-label={model.newLineLabel}
                    aria-haspopup="dialog"
                    className={STYLE}
                    style={sceneArea(SIGN.left, newLineY(model.lines.length) - aroundSign, 124, SIGN_HEIGHT + aroundSign * 2)}
                    {...highlight({ kind: 'newLine' })}
                    onClick={onOpenNewLine}
                />
            )}
        </>
    );
};
