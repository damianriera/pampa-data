// Plain HTTP GETs of public store pages and JSON. No proxies, no browser: stores behind a bot check are reported as failed.
export const USER_AGENT = 'Mozilla/5.0 (compatible; pampa-data-shopify-analyzer/0.1; +https://apify.com/pampa-data)';
export const MAX_HTML_BYTES = 4 * 1024 * 1024;
export const MAX_JSON_BYTES = 12 * 1024 * 1024;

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

/** Bot checks and challenge pages (Cloudflare, Vercel, Shopify's own) that plain requests cannot pass. */
export function isChallenge(text = '') {
    const head = text.slice(0, 20000);
    return /Vercel Security Checkpoint|cf-chl-|Just a moment\.\.\.|Attention Required! \| Cloudflare|challenge-platform|_Incapsula_Resource|px-captcha|Your connection needs to be verified/i.test(head);
}

/**
 * GET a URL. Retries 429/5xx and network errors with exponential backoff (not bot-check pages).
 * Returns { url, statusCode, type, text }. Throws FetchError on HTTP errors after the retries.
 */
export async function get(url, { fetchImpl = fetch, accept = 'text/html,application/xhtml+xml,*/*;q=0.8', maxBytes = MAX_HTML_BYTES,
    timeoutMs = 30000, retries = 2, retryDelayMs = 2000 } = {}) {
    for (let attempt = 0; ; attempt++) {
        let res;
        try {
            res = await fetchImpl(url, {
                redirect: 'follow',
                signal: AbortSignal.timeout(timeoutMs),
                headers: { 'user-agent': USER_AGENT, accept, 'accept-language': 'en' },
            });
        } catch (err) {
            if (attempt < retries) {
                await sleep(retryDelayMs * 2 ** attempt);
                continue;
            }
            throw new FetchError(err.name === 'TimeoutError' ? 'Timed out' : (err.cause?.code ?? err.message));
        }
        const type = res.headers.get('content-type') ?? '';
        if (res.status === 429 || res.status >= 500) {
            const body = (await readLimited(res, 64 * 1024).catch(() => Buffer.alloc(0))).toString('utf8');
            if (isChallenge(body)) throw new FetchError(`Blocked by a bot check (HTTP ${res.status})`, res.status);
            if (attempt < retries) {
                const wait = Number(res.headers.get('retry-after'));
                await sleep(Number.isFinite(wait) && wait > 0 && wait <= 30 ? wait * 1000 : retryDelayMs * 2 ** attempt);
                continue;
            }
            throw new FetchError(`HTTP ${res.status}`, res.status);
        }
        if (res.status >= 400) {
            const body = (await readLimited(res, 64 * 1024).catch(() => Buffer.alloc(0))).toString('utf8');
            throw new FetchError(isChallenge(body) ? `Blocked by a bot check (HTTP ${res.status})` : `HTTP ${res.status}`, res.status);
        }
        let buffer;
        try {
            buffer = await readLimited(res, maxBytes);
        } catch (err) {
            throw new FetchError(err.name === 'TimeoutError' || err.name === 'AbortError' ? 'Timed out' : (err.cause?.code ?? err.message), res.status);
        }
        return { url: res.url || url, statusCode: res.status, type, text: buffer.toString('utf8') };
    }
}

/** GET a JSON endpoint; returns the parsed body or null when it is missing, not JSON, or blocked. */
export async function getJson(url, opts = {}) {
    let res;
    try {
        res = await get(url, { ...opts, accept: 'application/json', maxBytes: MAX_JSON_BYTES });
    } catch (err) {
        if (err instanceof FetchError) return { error: err };
        throw err;
    }
    if (!/json/i.test(res.type)) return { error: new FetchError('Not JSON', res.statusCode), finalUrl: res.url };
    try {
        return { data: JSON.parse(res.text), finalUrl: res.url };
    } catch {
        return { error: new FetchError('Invalid JSON', res.statusCode), finalUrl: res.url };
    }
}

/** robots.txt text, or '' when missing/unreachable (a missing file allows everything). */
export async function fetchRobots(origin, { fetchImpl = fetch } = {}) {
    try {
        const res = await get(`${origin}/robots.txt`, { fetchImpl, accept: 'text/plain,*/*;q=0.5', maxBytes: 512 * 1024, retries: 0, timeoutMs: 10000 });
        return /html/i.test(res.type) ? '' : res.text;
    } catch {
        return '';
    }
}
