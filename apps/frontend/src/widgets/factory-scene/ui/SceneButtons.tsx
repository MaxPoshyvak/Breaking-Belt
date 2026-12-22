'use client';

import type { MachinePlace } from '@my-app/types';
import { useTranslations } from 'next-intl';
import type { CSSProperties, FocusEvent } from 'react';
import type { SceneModel, SceneTarget } from '../lib/createFactoryScene';
import { ARM_BASE, lineY, MACHINE, machineX, newLineY, SIGN } from '../lib/layout';

interface Props {
    model: SceneModel;
    onOpenLine: (position: number) => void;
    onOpenPlace: (place: MachinePlace) => void;
    onOpenNewLine: () => void;
    /** The picture shows which thing is under the mouse or in focus. */
    onActive: (target: SceneTarget | null) => void;
}

/** A place in the scene, in art pixels. */
const at = (left: number, top: number, width: number, height: number): CSSProperties => ({
    left: `calc(var(--u) * ${left})`,
    top: `calc(var(--u) * ${top})`,
    width: `calc(var(--u) * ${width})`,
    height: `calc(var(--u) * ${height})`,
});

const STYLE = 'absolute cursor-pointer outline-none';

/** Real buttons over the parts of the picture that can be pressed, so the keyboard reaches them too. */
export const SceneButtons = ({ model, onOpenLine, onOpenPlace, onOpenNewLine, onActive }: Props) => {
    const t = useTranslations('scene');
    const highlight = (target: SceneTarget) => ({
        onPointerEnter: () => onActive(target),
        onPointerLeave: () => onActive(null),
        onFocus: (event: FocusEvent) => event.currentTarget.matches(':focus-visible') && onActive(target),
        onBlur: () => onActive(null),
    });
    return (
        <>
            {model.lines.map(({ position, label, slots }) => {
                const y = lineY(position);
                return (
                    <div key={position}>
                        <button
                            type="button"
                            aria-label={t('line', { position, filter: label })}
                            aria-haspopup="dialog"
                            className={STYLE}
                            style={at(ARM_BASE.left, y + ARM_BASE.top, 105, SIGN.top - ARM_BASE.top + 16)}
                            {...highlight({ kind: 'line', position })}
                            onClick={() => onOpenLine(position)}
                        />
                        {slots.map((machine, index) => {
                            const slot = index + 1;
                            return (
                                <button
                                    key={slot}
                                    type="button"
                                    aria-label={t(machine ? `${machine.kind}Slot` : 'emptySlot', { position, slot })}
                                    aria-haspopup="dialog"
                                    className={STYLE}
                                    style={at(machineX(slot), y + MACHINE.top, MACHINE.width, MACHINE.height)}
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
                    style={at(SIGN.left, newLineY(model.lines.length), 110, 15)}
                    {...highlight({ kind: 'newLine' })}
                    onClick={onOpenNewLine}
                />
            )}
        </>
    );
};
