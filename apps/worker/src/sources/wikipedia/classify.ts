import { BIG_EDIT_MIN_BYTES } from '@my-app/engine';
import { newEventSchema, wikimediaChangeSchema, wikimediaHeadSchema, type NewEvent } from '@my-app/types';
import { isWikipedia } from '../../config/sources';
import type { HotTopics } from './hot-topics';
import type { MassAuthors } from './mass-authors';

export type Classified = { status: 'ok'; events: NewEvent[] } | { status: 'ignored' } | { status: 'bad' };

const articleUrl = (site: string, title: string) => `${site}/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`;

/** Turns one raw stream message into events: the edit itself and, sometimes, a hot topic. */
export const classifyChange = (raw: string, hotTopics: HotTopics, massAuthors: MassAuthors): Classified => {
    let json: unknown;
    try {
        json = JSON.parse(raw);
    } catch {
        return { status: 'bad' };
    }

    // Most of the stream is not for us (bots, other wikis, log entries). Only what is left must be well formed.
    const head = wikimediaHeadSchema.safeParse(json);
    if (!head.success) return { status: 'bad' };
    const { type, namespace, bot, meta } = head.data;
    if (bot === true || namespace !== 0) return { status: 'ignored' };
    if ((type !== 'edit' && type !== 'new') || !meta.domain || !isWikipedia(meta.domain)) return { status: 'ignored' };

    const parsed = wikimediaChangeSchema.safeParse(json);
    if (!parsed.success) return { status: 'bad' };
    const change = parsed.data;

    const at = change.timestamp * 1000;
    const isNew = change.type === 'new';
    if (isNew && massAuthors.isOne(`${change.wiki}:${change.user}`, at)) return { status: 'ignored' };

    const site = `https://${change.meta.domain}`;
    const bytes = change.length.new - (change.length.old ?? 0);
    const base = { source: change.wiki, title: change.title, occurredAt: new Date(at) };

    const event = newEventSchema.safeParse({
        ...base,
        type: isNew ? 'new_article' : bytes >= BIG_EDIT_MIN_BYTES ? 'big_edit' : 'edit',
        url: isNew ? articleUrl(site, change.title) : `${site}/w/index.php?diff=${change.revision.new}`,
        meta: { bytes },
    });
    if (!event.success) return { status: 'bad' };
    const events = [event.data];

    const editors = hotTopics.add(`${change.wiki}:${change.title}`, change.user, at);
    if (editors !== null) {
        events.push({ ...base, type: 'hot_topic', url: articleUrl(site, change.title), meta: { editors } });
    }
    return { status: 'ok', events };
};
