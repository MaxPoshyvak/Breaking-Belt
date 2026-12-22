import type { FactoryState, MachinePlace, PriceMultipliers } from '@my-app/types';
import type { usePlaceMachine } from '../hooks/usePlaceMachine';

/** What every part of the machine dialog gets. */
export interface MachineProps {
    /** The place that was pressed. */
    place: MachinePlace;
    factory: FactoryState;
    multipliers: PriceMultipliers;
    /** Whether the bot can write to this player. */
    isConnected: boolean;
    actions: ReturnType<typeof usePlaceMachine>;
    /** Opens the dialog that connects Telegram. */
    onConnect: () => void;
    /** Opens the arm and the filter of a line. */
    onOpenLine: (position: number) => void;
    /** Closes the window and gives the machine from this place to the mouse. */
    onMove: (from: MachinePlace) => void;
    onClose: () => void;
}
