import { feedItemSchema, type FeedItem } from '@my-app/types';
import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    parseTagValue: false,
    trimValues: true,
    processEntities: true,
    htmlEntities: true,
    isArray: (name) => name === 'item' || name === 'entry' || name === 'link',
});

const text = (node: unknown): unknown =>
    typeof node === 'object' && node !== null && '#text' in node ? (node as { '#text': unknown })['#text'] : node;

type Node = Record<string, unknown>;

const linkOf = (links: unknown): unknown => {
    if (!Array.isArray(links)) return undefined;
    // RSS keeps the address inside the tag, Atom in `href`.
    const atom = links.find((link: Node) => link?.['@href'] && (link['@rel'] ?? 'alternate') === 'alternate') as Node;
    return atom ? atom['@href'] : text(links[0]);
};

/** Reads RSS 2.0 and Atom. Items that are not well formed are skipped and counted. */
export const parseFeed = (xml: string): { items: FeedItem[]; bad: number } => {
    const document = parser.parse(xml) as { rss?: { channel?: Node }; feed?: Node };
    const nodes = document.rss?.channel?.item ?? document.feed?.entry;
    if (!document.rss && !document.feed) throw new Error('Not an RSS or Atom feed');

    const items: FeedItem[] = [];
    let bad = 0;
    for (const node of (nodes ?? []) as Node[]) {
        const item = feedItemSchema.safeParse({
            title: text(node.title),
            link: linkOf(node.link),
            publishedAt: text(node.pubDate ?? node.published ?? node.updated),
        });
        if (item.success) items.push(item.data);
        else bad += 1;
    }
    return { items, bad };
};
