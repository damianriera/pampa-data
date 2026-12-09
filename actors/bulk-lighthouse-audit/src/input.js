import { normalizeBudgets } from './checks.js';

export class InputError extends Error {}

export const MAX_URLS = 2000;
export const DEVICES = ['mobile', 'desktop'];
export const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
export const THROTTLING = ['simulate', 'none'];

/** "example.com/pricing" -> URL. Returns null for values that are not public web addresses. */
export function toUrl(value) {
    if (typeof value !== 'string') return null;
    let s = value.trim();
    if (!s) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
    let url;
    try {
        url = new URL(s);
    } catch {
        return null;
    }
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const host = url.hostname;
    if (!host.includes('.') || host.endsWith('.') || /^[\d.]+$/.test(host) || host.startsWith('[')) return null;
    if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(host)) return null;
    return url;
}

function listOf(raw, keys) {
    const values = [];
    for (const key of keys) {
        const v = raw[key];
        if (v == null) continue;
        if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
        for (const item of v) values.push(typeof item === 'object' && item ? item.url : item);
    }
    return values;
}

function choices(raw, key, allowed, fallback) {
    let v = raw[key];
    if (v == null || v === '' || (Array.isArray(v) && v.length === 0)) v = fallback;
    const list = (Array.isArray(v) ? v : [v]).map((s) => String(s).trim().toLowerCase().replace(/^best_?practices$/, 'best-practices'));
    for (const item of list) {
        if (!allowed.includes(item)) throw new InputError(`"${key}" accepts: ${allowed.join(', ')} (got "${item}").`);
    }
    return [...new Set(list)];
}

export function normalizeInput(raw = {}) {
    const values = listOf(raw, ['urls', 'startUrls']);
    const sitemapValues = listOf(raw, ['sitemaps']).filter((v) => typeof v === 'string' && v.trim());
    if (values.length === 0 && sitemapValues.length === 0) {
        throw new InputError('Add at least one web page URL to "urls", or a website or sitemap to "sitemaps".');
    }

    const int = (name, d, min, max) => {
        const v = raw[name];
        if (v === undefined || v === null || v === '') return d;
        const n = Number(v);
        if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`"${name}" must be a whole number from ${min} to ${max}.`);
        return n;
    };
    const bool = (v, d) => (v === undefined || v === null ? d : Boolean(v));

    const invalid = [];
    const urls = [];
    for (const value of values) {
        const url = toUrl(value);
        if (!url) invalid.push(String(value));
        else if (!urls.includes(url.href)) urls.push(url.href);
    }
    const sitemaps = [];
    for (const value of sitemapValues) {
        const url = toUrl(value);
        if (!url) invalid.push(String(value));
        else if (!sitemaps.includes(url.href)) sitemaps.push(url.href);
    }
    if (urls.length === 0 && sitemaps.length === 0) throw new InputError(`None of the values are web addresses: ${invalid.slice(0, 5).join(', ')}`);
    let urlFilter = null;
    const pattern = String(raw.sitemapUrlFilter ?? '').trim();
    if (pattern) {
        try {
            urlFilter = new RegExp(pattern, 'i');
        } catch {
            throw new InputError(`"sitemapUrlFilter" is not a valid regular expression: ${pattern}`);
        }
    }
    let budgets;
    try {
        budgets = normalizeBudgets(raw.budgets);
    } catch (err) {
        throw new InputError(err.message);
    }
    if (urls.length > MAX_URLS) throw new InputError(`At most ${MAX_URLS} URLs per run (got ${urls.length}). Split them into several runs.`);

    const devices = choices(raw, 'devices', DEVICES, raw.device ?? 'mobile');
    const categories = CATEGORIES.filter((c) => choices(raw, 'categories', CATEGORIES, CATEGORIES).includes(c));
    const [throttling] = choices(raw, 'throttling', THROTTLING, 'simulate');
    const googleApiKey = String(raw.googleApiKey ?? '').trim();
    if (googleApiKey && !/^[A-Za-z0-9_-]{20,60}$/.test(googleApiKey)) {
        throw new InputError('"googleApiKey" does not look like a Google API key (it usually starts with "AIza").');
    }

    return {
        urls,
        sitemaps,
        maxPagesPerSite: int('maxPagesPerSite', 20, 1, MAX_URLS),
        urlFilter,
        budgets,
        compareWithPreviousRun: bool(raw.compareWithPreviousRun, false),
        regressionThreshold: int('regressionThreshold', 10, 1, 100),
        invalid,
        devices,
        categories,
        throttling,
        topIssues: int('topIssues', 5, 0, 20),
        saveHtmlReport: bool(raw.saveHtmlReport, true),
        saveJsonReport: bool(raw.saveJsonReport, false),
        googleApiKey,
        timeoutSecs: int('timeoutSecs', 90, 30, 180),
        maxConcurrency: int('maxConcurrency', null, 1, 4),
        debugLog: bool(raw.debugLog, false),
    };
}
