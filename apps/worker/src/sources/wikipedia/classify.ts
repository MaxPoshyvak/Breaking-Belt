import { BIG_EDIT_MIN_BYTES } from '@my-app/engine';
import { newEventSchema, wikimediaChangeSchema, wikimediaHeadSchema, type NewEvent } from '@my-app/types';
import type { HotTopics } from './hot-topics';

export type Classified = { status: 'ok'; events: NewEvent[] } | { status: 'ignored' } | { status: 'bad' };

const articleUrl = (site: string, title: string) => `${site}/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`;

/** Turns one raw stream message into events: the edit itself and, sometimes, a hot topic. */
export const classifyChange = (raw: string, wikis: ReadonlySet<string>, hotTopics: HotTopics): Classified => {
    let json: unknown;
    try {
        json = JSON.parse(raw);
    } catch {
        return { status: 'bad' };
    }

    // Most of the stream is not for us (bots, other wikis, log entries). Only what is left must be well formed.
    const head = wikimediaHeadSchema.safeParse(json);
    if (!head.success) return { status: 'bad' };
    const { type, wiki, namespace, bot, meta } = head.data;
    if (meta.domain === 'canary' || bot === true || namespace !== 0) return { status: 'ignored' };
    if ((type !== 'edit' && type !== 'new') || !wiki || !wikis.has(wiki)) return { status: 'ignored' };

    const parsed = wikimediaChangeSchema.safeParse(json);
    if (!parsed.success) return { status: 'bad' };
    const change = parsed.data;

    const site = `https://${change.wiki.slice(0, -'wiki'.length).replaceAll('_', '-')}.wikipedia.org`;
    const isNew = change.type === 'new';
    const bytes = change.length.new - (change.length.old ?? 0);
    const base = { source: change.wiki, title: change.title, occurredAt: new Date(change.timestamp * 1000) };

    const event = newEventSchema.safeParse({
        ...base,
        type: isNew ? 'new_article' : bytes >= BIG_EDIT_MIN_BYTES ? 'big_edit' : 'edit',
        url: isNew ? articleUrl(site, change.title) : `${site}/w/index.php?diff=${change.revision.new}`,
        meta: { bytes },
    });
    if (!event.success) return { status: 'bad' };
    const events = [event.data];

    const editors = hotTopics.add(`${change.wiki}:${change.title}`, change.user, change.timestamp * 1000);
    if (editors !== null) {
        events.push({ ...base, type: 'hot_topic', url: articleUrl(site, change.title), meta: { editors } });
    }
    return { status: 'ok', events };
};
