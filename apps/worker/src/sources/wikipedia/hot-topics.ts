import { HOT_TOPIC } from '@my-app/engine';
import { editorHash } from './editor-hash';

const WINDOW_MS = HOT_TOPIC.windowMinutes * 60_000;
const REPEAT_MS = HOT_TOPIC.repeatHours * 3_600_000;

/**
 * Counts different editors per article within the last hour.
 * Nothing here is stored, and the names are hashed.
 */
export class HotTopics {
    private readonly editors = new Map<string, Map<string, number>>();
    private readonly hotAt = new Map<string, number>();
    private cleanedAt = 0;

    /** After a restart: this article was hot at that time, so the stream that is read again does not make it hot twice. */
    remember(article: string, at: number) {
        this.hotAt.set(article, Math.max(at, this.hotAt.get(article) ?? 0));
    }

    /** Returns the number of editors when the article has just become hot, otherwise null. */
    add(article: string, editor: string, at: number): number | null {
        this.clean(at);
        const seen = this.editors.get(article) ?? new Map<string, number>();
        this.editors.set(article, seen);
        const id = editorHash(editor);
        seen.set(id, Math.max(at, seen.get(id) ?? 0));

        let count = 0;
        for (const time of seen.values()) if (time > at - WINDOW_MS) count += 1;
        const last = this.hotAt.get(article);
        if (count < HOT_TOPIC.editors || (last !== undefined && at < last + REPEAT_MS)) return null;
        this.hotAt.set(article, at);
        return count;
    }

    private clean(now: number) {
        if (now < this.cleanedAt + 60_000) return;
        this.cleanedAt = now;
        for (const [article, seen] of this.editors) {
            for (const [id, time] of seen) if (time <= now - WINDOW_MS) seen.delete(id);
            if (seen.size === 0) this.editors.delete(article);
        }
        for (const [article, time] of this.hotAt) if (time <= now - REPEAT_MS) this.hotAt.delete(article);
    }
}
