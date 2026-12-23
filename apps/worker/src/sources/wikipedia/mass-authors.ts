import { MASS_AUTHOR } from '@my-app/engine';
import { editorHash } from './editor-hash';

const WINDOW_MS = MASS_AUTHOR.windowMinutes * 60_000;

/** Finds editors who create articles one after another. Nothing here is stored, and the names are hashed. */
export class MassAuthors {
    private readonly created = new Map<string, number[]>();
    private cleanedAt = 0;

    /** Counts one new article. True when this editor has already created too many of them. */
    isOne(editor: string, at: number): boolean {
        this.clean(at);
        const id = editorHash(editor);
        const times = [...(this.created.get(id) ?? []), at].slice(-MASS_AUTHOR.articles - 1);
        this.created.set(id, times);
        return times.filter((time) => time > at - WINDOW_MS).length > MASS_AUTHOR.articles;
    }

    private clean(now: number) {
        if (now < this.cleanedAt + 60_000) return;
        this.cleanedAt = now;
        for (const [id, times] of this.created) {
            if (times.every((time) => time <= now - WINDOW_MS)) this.created.delete(id);
        }
    }
}
