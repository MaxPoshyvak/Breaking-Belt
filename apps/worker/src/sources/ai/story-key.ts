const TRACKING = /^(utm_.*|ref|ref_src|source|fbclid|gclid|mc_cid|mc_eid)$/i;

/** The same page gets the same key, however it was linked. */
export const storyKey = (link: string): string => {
    const url = new URL(link);
    for (const name of [...url.searchParams.keys()]) if (TRACKING.test(name)) url.searchParams.delete(name);
    url.searchParams.sort();
    const host = url.hostname.replace(/^(www|m|amp)\./, '');
    const path = url.pathname.replace(/\/+$/, '');
    return `${host}${path}${url.search}`;
};
