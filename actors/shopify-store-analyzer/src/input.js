export class InputError extends Error {}

export const MAX_STORES = 5000;

/** "Example.com/shop" -> URL origin "https://example.com". Returns null for values that are not public web addresses. */
export function toOrigin(value) {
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
    const host = url.hostname.toLowerCase();
    if (!host.includes('.') || host.endsWith('.') || /^[\d.]+$/.test(host) || host.startsWith('[')) return null;
    if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) return null;
    return `https://${host}`;
}

export function normalizeInput(raw = {}) {
    const values = [];
    for (const key of ['stores', 'websites', 'domains', 'urls', 'startUrls']) {
        const v = raw[key];
        if (v == null) continue;
        if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
        for (const item of v) values.push(typeof item === 'object' && item ? item.url : item);
    }
    if (values.length === 0) throw new InputError('Add at least one store to "stores".');

    const targets = [];
    const invalid = [];
    const seen = new Set();
    for (const value of values) {
        const origin = toOrigin(value);
        if (!origin) {
            invalid.push(String(value));
            continue;
        }
        const key = origin.replace('://www.', '://');
        if (seen.has(key)) continue;
        seen.add(key);
        targets.push({ input: String(value).trim(), origin, hostname: new URL(origin).hostname });
    }
    if (targets.length > MAX_STORES) {
        throw new InputError(`At most ${MAX_STORES} stores per run (got ${targets.length}). Split them into several runs.`);
    }

    const int = (name, d, min, max) => {
        const n = Number(raw[name] ?? d);
        if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`"${name}" must be a whole number from ${min} to ${max}.`);
        return n;
    };
    const bool = (name, d) => (raw[name] === undefined || raw[name] === null ? d : Boolean(raw[name]));

    return {
        targets,
        invalid,
        maxProductsPerStore: int('maxProductsPerStore', 1000, 0, 25000),
        newestProductsCount: int('newestProductsCount', 5, 0, 50),
        includeApps: bool('includeApps', true),
        respectRobotsTxt: bool('respectRobotsTxt', true),
        maxConcurrency: int('maxConcurrency', 5, 1, 20),
    };
}
