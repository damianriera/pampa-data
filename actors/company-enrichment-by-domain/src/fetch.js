// Plain HTTP GETs of public pages. No proxies, no browser: sites that block plain requests are reported as failed.
export const USER_AGENT = 'Mozilla/5.0 (compatible; pampa-data-company-enrichment/0.1; +https://apify.com/pampa-data)';
export const MAX_HTML_BYTES = 3 * 1024 * 1024;

export class FetchError extends Error {
    constructor(message, statusCode = null) {
        super(message);
        this.statusCode = statusCode;
    }
}

/** Reads at most maxBytes of a response body. */
export async function readLimited(res, maxBytes) {
    if (!res.body) return Buffer.alloc(0);
    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
        if (size > maxBytes) break;
    }
    reader.cancel().catch(() => {});
    return Buffer.concat(chunks);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET an HTML page; retries once on 429/5xx and network errors. Returns { url, statusCode, html }. */
export async function fetchPage(url, { fetchImpl = fetch, timeoutMs = 25000, retries = 1, retryDelayMs = 2000 } = {}) {
    for (let attempt = 0; ; attempt++) {
        let res;
        try {
            res = await fetchImpl(url, {
                redirect: 'follow',
                signal: AbortSignal.timeout(timeoutMs),
                headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': 'en' },
            });
        } catch (err) {
            if (attempt < retries) {
                await sleep(retryDelayMs * 2 ** attempt);
                continue;
            }
            throw new FetchError(err.name === 'TimeoutError' ? 'Timed out' : (err.cause?.code ?? err.message));
        }
        if (res.status === 429 || res.status >= 500) {
            res.body?.cancel?.().catch(() => {});
            if (attempt < retries) {
                await sleep(retryDelayMs * 2 ** attempt);
                continue;
            }
        }
        if (res.status >= 400) {
            res.body?.cancel?.().catch(() => {});
            throw new FetchError(`HTTP ${res.status}`, res.status);
        }
        const type = res.headers.get('content-type') ?? '';
        if (type && !/html|xml|text\/plain/i.test(type)) {
            res.body?.cancel?.().catch(() => {});
            throw new FetchError(`Not an HTML page (${type.split(';')[0]})`, res.status);
        }
        let buffer;
        try {
            buffer = await readLimited(res, MAX_HTML_BYTES);
        } catch (err) {
            throw new FetchError(err.name === 'TimeoutError' || err.name === 'AbortError' ? 'Timed out' : (err.cause?.code ?? err.message), res.status);
        }
        const headers = {};
        for (const [k, v] of res.headers) if (k !== 'set-cookie') headers[k] = v;
        const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
        return { url: res.url || url, statusCode: res.status, html: buffer.toString('utf8'), headers, setCookies };
    }
}

/** robots.txt text, or '' when missing/unreachable (a missing file allows everything). */
export async function fetchRobots(origin, { fetchImpl = fetch } = {}) {
    try {
        const res = await fetchImpl(`${origin}/robots.txt`, {
            redirect: 'follow',
            signal: AbortSignal.timeout(10000),
            headers: { 'user-agent': USER_AGENT, accept: 'text/plain,*/*;q=0.5' },
        });
        if (!res.ok) {
            res.body?.cancel?.().catch(() => {});
            return '';
        }
        const type = res.headers.get('content-type') ?? '';
        if (/html/i.test(type)) {
            res.body?.cancel?.().catch(() => {});
            return '';
        }
        return (await readLimited(res, 512 * 1024)).toString('utf8');
    } catch {
        return '';
    }
}
