'use client';

import type { MachinePlace } from '@my-app/types';
import { useTranslations } from 'next-intl';
import type { CSSProperties } from 'react';
import type { SceneModel } from '../lib/createFactoryScene';
import { ARM_BASE, lineY, MACHINE, machineX, SIGN } from '../lib/layout';

interface Props {
    model: SceneModel;
    onOpenLine: (position: number) => void;
    onOpenPlace: (place: MachinePlace) => void;
    onOpenNewLine: () => void;
}

/** A place in the scene, in art pixels. */
const at = (left: number, top: number, width: number, height: number): CSSProperties => ({
    left: `calc(var(--u) * ${left})`,
    top: `calc(var(--u) * ${top})`,
    width: `calc(var(--u) * ${width})`,
    height: `calc(var(--u) * ${height})`,
});

const STYLE = 'absolute cursor-pointer hover:bg-money/10';

/** Real buttons over the parts of the picture that can be pressed, so the keyboard reaches them too. */
export const SceneButtons = ({ model, onOpenLine, onOpenPlace, onOpenNewLine }: Props) => {
    const t = useTranslations('scene');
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
                            onClick={() => onOpenLine(position)}
                        />
                        {slots.map((machine, index) => {
                            const slot = index + 1;
                            return (
                                <button
                                    key={slot}
                                    type="button"
                                    aria-label={t(machine ? 'packerSlot' : 'emptySlot', { position, slot })}
                                    aria-haspopup="dialog"
                                    className={STYLE}
                                    style={at(machineX(slot), y + MACHINE.top, MACHINE.width, MACHINE.height)}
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
                    style={at(SIGN.left, lineY(model.lines.length + 1) - 26, 110, 15)}
                    onClick={onOpenNewLine}
                />
            )}
        </>
    );
};
