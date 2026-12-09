// Google Play web pages. We read only pages that play.google.com/robots.txt allows (app details,
// developer and category pages) and never /store/search, /_/ (batchexecute), /store/xhr or data safety pages.

const BASE = 'https://play.google.com/store/apps';

export class HttpError extends Error {
    constructor(status, url) {
        super(`HTTP ${status} for ${url.split('&')[0]}`);
        this.status = status;
    }
}

export class NotFoundError extends Error {}

const params = (extra, { country, language }) => new URLSearchParams({ ...extra, hl: language, gl: country.toUpperCase() });

export const detailsUrl = (appId, opts) => `${BASE}/details?${params({ id: appId }, opts)}`;
export const developerUrl = (dev, opts) => (dev.type === 'id'
    ? `${BASE}/dev?${params({ id: dev.value }, opts)}`
    : `${BASE}/developer?${params({ id: dev.value }, opts)}`);
export const categoryUrl = (code, opts) => `${BASE}/category/${code}?${params({}, opts)}`;

/** All AF_initDataCallback data blocks of a Play page, by key ("ds:5" and so on). */
export function dataBlocks(html) {
    const re = /AF_initDataCallback\(\{key: '(ds:\d+)', hash: '\d+', data:([\s\S]*?), sideChannel: \{\}\}\);<\/script>/g;
    const out = {};
    let m;
    while ((m = re.exec(html))) {
        try {
            out[m[1]] = JSON.parse(m[2]);
        } catch {
            // A block we do not need; skip it.
        }
    }
    return out;
}

/** The app details array of a details page (the block whose [1][2][77][0] is the package name). */
export function parseDetails(html, appId) {
    for (const block of Object.values(dataBlocks(html))) {
        const d = block?.[1]?.[2];
        if (Array.isArray(d) && typeof d?.[77]?.[0] === 'string' && (!appId || d[77][0] === appId)) return d;
    }
    throw new Error('Google Play changed its page layout: app details not found.');
}

/**
 * Package names of the app cards on a developer or category page, in page order, without duplicates.
 * An app card is an array that starts with [packageName, 7].
 */
export function parseAppList(html) {
    const ids = [];
    const seen = new Set();
    const walk = (n) => {
        if (!Array.isArray(n)) {
            if (n && typeof n === 'object') for (const v of Object.values(n)) walk(v);
            return;
        }
        const head = n[0];
        if (Array.isArray(head) && head[1] === 7 && typeof head[0] === 'string' && /^[a-zA-Z][\w]*(\.[\w]+)+$/.test(head[0])) {
            if (!seen.has(head[0])) {
                seen.add(head[0]);
                ids.push(head[0]);
            }
            return;
        }
        for (const c of n) walk(c);
    };
    const blocks = dataBlocks(html);
    for (const key of Object.keys(blocks).sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)))) walk(blocks[key]);
    return ids;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function defaultGet(url, timeoutMs) {
    const res = await fetch(url, {
        headers: { 'user-agent': UA, accept: 'text/html', 'accept-language': 'en-US,en;q=0.8' },
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'follow',
    });
    return { status: res.status, body: res.status === 200 ? await res.text() : '' };
}

/**
 * A polite client: at most one request every `intervalMs` (default 250 ms, 4 per second) and
 * exponential backoff on 429/5xx and network errors. A 404 means the app or page does not exist
 * in that country. No proxies: if Google keeps answering 429 the run reports the failure.
 */
export function createClient({ intervalMs = 250, retries = 4, backoffMs = 5000, timeoutMs = 30000, getImpl = defaultGet, sleepImpl = sleep, now = Date.now } = {}) {
    let nextSlot = 0;
    let chain = Promise.resolve();
    const waitTurn = () => {
        const turn = chain.then(async () => {
            const wait = nextSlot - now();
            if (wait > 0) await sleepImpl(wait);
            nextSlot = now() + intervalMs;
        });
        chain = turn.catch(() => {});
        return turn;
    };
    let requests = 0;

    async function getHtml(url) {
        let lastErr;
        for (let attempt = 0; attempt <= retries; attempt++) {
            if (attempt > 0) await sleepImpl(backoffMs * 2 ** (attempt - 1));
            await waitTurn();
            requests++;
            let res;
            try {
                res = await getImpl(url, timeoutMs);
            } catch (err) {
                lastErr = err;
                continue;
            }
            if (res.status === 200) return res.body;
            if (res.status === 404) throw new NotFoundError('Not found on Google Play in this country');
            lastErr = new HttpError(res.status, url);
            if (res.status !== 429 && res.status < 500) throw lastErr;
        }
        throw lastErr;
    }

    return {
        getHtml,
        get requests() { return requests; },
        details: async (appId, opts) => parseDetails(await getHtml(detailsUrl(appId, opts)), appId),
        developerApps: async (dev, opts) => parseAppList(await getHtml(developerUrl(dev, opts))),
        categoryApps: async (code, opts) => parseAppList(await getHtml(categoryUrl(code, opts))),
    };
}
