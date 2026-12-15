// A small paced HTTP client: one request every `intervalMs`, retries on 403/429/5xx, timeouts and network errors.

export class HttpError extends Error {
    constructor(status, url) {
        super(`HTTP ${status} for ${url.split('?')[0]}`);
        this.status = status;
    }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const UA = 'Mozilla/5.0 (compatible; pampa-data-app-store-top-charts/0.1; +https://apify.com/pampa-data)';

async function defaultGet(url, timeoutMs) {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
    return { status: res.status, body: res.status === 200 ? await res.text() : '' };
}

export function createClient({ intervalMs = 500, retries = 4, backoffMs = 3000, timeoutMs = 20000, retryStatuses = [403, 429], getImpl = defaultGet, sleepImpl = sleep, now = Date.now } = {}) {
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

    async function getText(url) {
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
            lastErr = new HttpError(res.status, url);
            if (!retryStatuses.includes(res.status) && res.status < 500) throw lastErr;
        }
        throw lastErr;
    }

    return {
        getText,
        get requests() { return requests; },
    };
}
