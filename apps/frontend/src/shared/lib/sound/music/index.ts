import type { Season } from '@/shared/lib/season';
import type { PieceName } from './pieces';

export { INSTRUMENTS, makeSample, sampleFor, type Instrument, type InstrumentName } from './instruments';
export { PIECES, type PieceName } from './pieces';
export { readPiece, type Note } from './score';

/** What plays on usual days and on holidays, one after another. */
export const PLAYLISTS: Record<Season | 'usual', readonly PieceName[]> = {
    usual: ['meadow', 'gears'],
    newYear: ['deckTheHalls', 'shchedryk', 'jingleBells'],
};

/** Loudness of all music next to the sounds of the game. */
export const MUSIC_VOLUME = 0.2;
