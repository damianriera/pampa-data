import { DEVICES } from './devices.js';

export class InputError extends Error {}

export const MAX_URLS = 5000;
export const FORMATS = ['png', 'jpeg', 'webp', 'pdf'];
export const WAIT_UNTIL = ['load', 'domcontentloaded', 'networkidle'];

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

/** Key-value store keys allow letters, digits and !-_.'() only. */
export function cleanPrefix(value) {
    const s = String(value ?? '').trim();
    if (!s) return '';
    if (!/^[a-zA-Z0-9!\-_.'()]{1,100}$/.test(s)) {
        throw new InputError('"keyPrefix" may only use letters, digits and ! - _ . \' ( ), up to 100 characters.');
    }
    return s;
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

function stringList(raw, key, max) {
    const v = raw[key];
    if (v == null || v === '') return [];
    const list = Array.isArray(v) ? v : String(v).split('\n');
    const out = list.map((s) => String(s ?? '').trim()).filter(Boolean);
    if (out.length > max) throw new InputError(`"${key}" takes at most ${max} entries.`);
    return out;
}

export function normalizeInput(raw = {}) {
    const values = listOf(raw, ['urls', 'startUrls']);
    if (values.length === 0) throw new InputError('Add at least one web page URL to "urls".');

    const int = (name, d, min, max) => {
        const v = raw[name];
        if (v === undefined || v === null || v === '') return d;
        const n = Number(v);
        if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`"${name}" must be a whole number from ${min} to ${max}.`);
        return n;
    };
    const bool = (v, d) => (v === undefined || v === null ? d : Boolean(v));
    const oneOf = (name, d, allowed) => {
        const v = String(raw[name] ?? d).toLowerCase().replace(/^jpg$/, 'jpeg');
        if (!allowed.includes(v)) throw new InputError(`"${name}" must be one of: ${allowed.join(', ')}.`);
        return v;
    };

    const invalid = [];
    const urls = [];
    for (const value of values) {
        const url = toUrl(value);
        if (!url) invalid.push(String(value));
        else if (!urls.includes(url.href)) urls.push(url.href);
    }
    if (urls.length === 0) throw new InputError(`None of the values are web addresses: ${invalid.slice(0, 5).join(', ')}`);
    if (urls.length > MAX_URLS) throw new InputError(`At most ${MAX_URLS} URLs per run (got ${urls.length}). Split them into several runs.`);

    const devices = stringList(raw, 'devices', 5).map((d) => d.toLowerCase());
    if (devices.length === 0) devices.push(String(raw.device ?? 'desktop').toLowerCase());
    for (const d of devices) {
        if (!DEVICES[d]) throw new InputError(`Unknown device "${d}". Use one of: ${Object.keys(DEVICES).join(', ')}.`);
    }

    const format = oneOf('format', 'png', FORMATS);
    const waitForSelector = String(raw.waitForSelector ?? '').trim();
    const elementSelector = String(raw.elementSelector ?? '').trim();
    if (elementSelector && format === 'pdf') throw new InputError('"elementSelector" works with image formats only, not PDF.');

    return {
        urls,
        invalid,
        devices: [...new Set(devices)],
        viewportWidth: int('viewportWidth', null, 200, 3840),
        viewportHeight: int('viewportHeight', null, 200, 2160),
        fullPage: bool(raw.fullPage, false),
        maxHeight: int('maxHeight', 15000, 500, 30000),
        format,
        quality: int('quality', 80, 1, 100),
        outputWidth: int('outputWidth', null, 50, 3840),
        waitUntil: oneOf('waitUntil', 'load', WAIT_UNTIL),
        delayMs: int('delayMs', 500, 0, 30000),
        waitForSelector,
        elementSelector,
        hideCookieBanners: bool(raw.hideCookieBanners, true),
        hideSelectors: stringList(raw, 'hideSelectors', 100),
        customCss: String(raw.customCss ?? ''),
        darkMode: bool(raw.darkMode, false),
        scrollToBottom: bool(raw.scrollToBottom, true),
        blockAds: bool(raw.blockAds, true),
        blockVideos: bool(raw.blockVideos, true),
        captureErrorPages: bool(raw.captureErrorPages, false),
        keyPrefix: cleanPrefix(raw.keyPrefix),
        timeoutSecs: int('timeoutSecs', 30, 5, 180),
        maxConcurrency: int('maxConcurrency', null, 1, 10),
    };
}
