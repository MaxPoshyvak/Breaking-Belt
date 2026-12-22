import type { ErrorCode } from '@my-app/types';

/** The rules do not allow this. The code tells the player why. */
export class GameError extends Error {
    constructor(readonly code: ErrorCode) {
        super(code);
        this.name = 'GameError';
    }
}
