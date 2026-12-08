import { globToRegExp } from './urls.js';

export class InputError extends Error {}

export const MAX_PAGES = 10000;
export const CRAWL_MODES = ['crawl', 'sitemap', 'list'];
export const EXTRACTION_MODES = ['auto', 'readability', 'mainElement', 'fullPage'];

/** "Example.com/docs" -> URL("https://example.com/docs"). Returns null for values that are not public web addresses. */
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
    if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) return null;
    url.hash = '';
    return url;
}

function listOf(raw, keys) {
    const values = [];
    for (const key of keys) {
        const v = raw[key];
        if (v == null) continue;
        if (typeof v === 'string') {
            values.push(...v.split(/[\n,]+/));
            continue;
        }
        if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
        for (const item of v) values.push(typeof item === 'object' && item ? item.url : item);
    }
    return values.filter((v) => v != null && String(v).trim());
}

function patterns(raw, key) {
    const list = listOf(raw, [key]);
    return list.map((p) => {
        try {
            return globToRegExp(String(p));
        } catch {
            throw new InputError(`"${key}" has a pattern that is not valid: ${p}`);
        }
    });
}

export function normalizeInput(raw = {}) {
    const values = listOf(raw, ['startUrls', 'urls']);
    if (values.length === 0) throw new InputError('Add at least one website or page to "startUrls".');

    const int = (name, d, min, max) => {
        const n = Number(raw[name] ?? d);
        if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`"${name}" must be a whole number from ${min} to ${max}.`);
        return n;
    };
    const bool = (v, d) => (v === undefined || v === null ? d : Boolean(v));
    const oneOf = (name, d, allowed) => {
        const v = raw[name] ?? d;
        if (!allowed.includes(v)) throw new InputError(`"${name}" must be one of: ${allowed.join(', ')}.`);
        return v;
    };

    const invalid = [];
    const startUrls = [];
    for (const value of values) {
        const url = toUrl(String(value));
        if (url) {
            if (!startUrls.includes(url.href)) startUrls.push(url.href);
        } else invalid.push(String(value));
    }
    if (startUrls.length === 0) throw new InputError(`None of the values are web addresses: ${invalid.slice(0, 5).join(', ')}`);

    const crawlMode = oneOf('crawlMode', 'crawl', CRAWL_MODES);
    const maxPages = int('maxPages', 100, 1, MAX_PAGES);
    if (crawlMode === 'list' && startUrls.length > MAX_PAGES) {
        throw new InputError(`At most ${MAX_PAGES} pages per run (got ${startUrls.length}). Split them into several runs.`);
    }

    const removeSelectors = String(raw.removeSelectors ?? '').trim();
    return {
        startUrls,
        invalid,
        crawlMode,
        maxPages,
        maxDepth: int('maxDepth', 5, 0, 50),
        stayWithinStartPath: bool(raw.stayWithinStartPath, true),
        includeUrlPatterns: patterns(raw, 'includeUrlPatterns'),
        excludeUrlPatterns: patterns(raw, 'excludeUrlPatterns'),
        extractionMode: oneOf('extractionMode', 'auto', EXTRACTION_MODES),
        removeSelectors,
        includeLinks: bool(raw.includeLinks, true),
        includeImages: bool(raw.includeImages, false),
        saveText: bool(raw.saveText, true),
        saveHtml: bool(raw.saveHtml, false),
        chunkByHeading: bool(raw.chunkByHeading, false),
        maxChunkTokens: int('maxChunkTokens', 800, 100, 8000),
        saveCombinedFiles: bool(raw.saveCombinedFiles, true),
        maxConcurrency: int('maxConcurrency', 5, 1, 20),
    };
}
