// Real-user field data (Chrome UX Report, last 28 days) from Google's CrUX API. Needs the user's own Google API key.
// https://developer.chrome.com/docs/crux/api

export const CRUX_ENDPOINT = 'https://chromeuxreport.googleapis.com/v1/records:queryRecord';

const METRICS = {
    largest_contentful_paint: 'lcp',
    interaction_to_next_paint: 'inp',
    cumulative_layout_shift: 'cls',
    first_contentful_paint: 'fcp',
    experimental_time_to_first_byte: 'ttfb',
};
// Core Web Vitals "good" thresholds at the 75th percentile.
const GOOD = { lcp: 2500, inp: 200, cls: 0.1 };

export class CruxKeyError extends Error {}

/** Flattens a CrUX record into { scope, lcpP75Ms, ..., passesCoreWebVitals }. */
export function parseCrux(record, scope) {
    const out = { scope, collectionPeriodEnd: null };
    const p = record?.collectionPeriod?.lastDate;
    if (p) out.collectionPeriodEnd = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
    const p75 = {};
    for (const [name, short] of Object.entries(METRICS)) {
        const m = record?.metrics?.[name];
        if (!m) continue;
        const v = Number(m.percentiles?.p75);
        p75[short] = Number.isFinite(v) ? v : null;
        const unit = short === 'cls' ? '' : 'Ms';
        out[`${short}P75${unit}`] = p75[short];
        const good = m.histogram?.[0]?.density;
        if (typeof good === 'number') out[`${short}GoodShare`] = Math.round(good * 1000) / 1000;
    }
    const known = ['lcp', 'inp', 'cls'].filter((k) => p75[k] != null);
    out.passesCoreWebVitals = known.length === 0 ? null
        : known.every((k) => p75[k] <= GOOD[k]) && p75.lcp != null && p75.cls != null;
    return out;
}

async function query(body, apiKey, fetchImpl) {
    for (let attempt = 0; ; attempt++) {
        const res = await fetchImpl(`${CRUX_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(20000),
        });
        if (res.status === 404) return null; // not enough Chrome users for this URL or origin
        if (res.ok) return (await res.json()).record;
        const text = await res.text().catch(() => '');
        if ((res.status === 400 && /API key/i.test(text)) || res.status === 403) {
            throw new CruxKeyError(`Google rejected the API key (HTTP ${res.status}). Enable the "Chrome UX Report API" for it.`);
        }
        if ((res.status === 429 || res.status >= 500) && attempt < 3) {
            await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
            continue;
        }
        throw new Error(`CrUX API HTTP ${res.status}`);
    }
}

/** Field data for the page, falling back to the whole origin. null when Google has none. */
export async function fetchCrux(url, device, apiKey, fetchImpl = fetch) {
    const formFactor = device === 'desktop' ? 'DESKTOP' : 'PHONE';
    const page = await query({ url, formFactor }, apiKey, fetchImpl);
    if (page) return parseCrux(page, 'url');
    const origin = await query({ origin: new URL(url).origin, formFactor }, apiKey, fetchImpl);
    return origin ? parseCrux(origin, 'origin') : null;
}
