const MAX_BYTES = 5_000_000;

/** Reads a page of another site. The user agent says who we are, as the sources ask. */
export const fetchText = async (url: string, userAgent: string): Promise<string> => {
    const response = await fetch(url, { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.text();
    if (body.length > MAX_BYTES) throw new Error('The answer is too large');
    return body;
};
