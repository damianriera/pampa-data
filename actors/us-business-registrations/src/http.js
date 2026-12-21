// A small paced HTTP client for the Socrata open data APIs: one request every `intervalMs`,
// retries with exponential backoff on 429/5xx, timeouts and network errors.

export class HttpError extends Error {
    constructor(status, url, detail = '') {
        super(`HTTP ${status} for ${url.split('?')[0]}${detail ? `: ${detail}` : ''}`);
        this.status = status;
    }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const UA = 'Mozilla/5.0 (compatible; pampa-data-us-business-registrations/0.1; +https://apify.com/pampa-data)';

function makeDefaultGet(appToken) {
    return async function defaultGet(url, timeoutMs) {
        const headers = { 'user-agent': UA, accept: 'application/json' };
        if (appToken) headers['x-app-token'] = appToken;
        const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
        return { status: res.status, body: await res.text() };
    };
}

/** Socrata error bodies are JSON with a "message"; keep a short version for the FAILED record. */
function errorDetail(body) {
    try {
        const j = JSON.parse(body);
        return String(j.message ?? j.error ?? '').split('\n')[0].slice(0, 200);
    } catch {
        return '';
    }
}

export function createClient({ appToken = '', intervalMs = 250, retries = 4, backoffMs = 2000, timeoutMs = 60000, getImpl, sleepImpl = sleep, now = Date.now } = {}) {
    const get = getImpl ?? makeDefaultGet(appToken);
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

    async function getJson(url) {
        let lastErr;
        for (let attempt = 0; attempt <= retries; attempt++) {
            if (attempt > 0) await sleepImpl(backoffMs * 2 ** (attempt - 1));
            await waitTurn();
            requests++;
            let res;
            try {
                res = await get(url, timeoutMs);
            } catch (err) {
                lastErr = err;
                continue;
            }
            if (res.status === 200) return JSON.parse(res.body);
            lastErr = new HttpError(res.status, url, errorDetail(res.body));
            if (res.status !== 429 && res.status < 500) throw lastErr;
        }
        throw lastErr;
    }

    return {
        getJson,
        get requests() { return requests; },
    };
}
