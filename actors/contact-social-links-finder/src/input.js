export class InputError extends Error {}

export const MAX_WEBSITES = 5000;

/**
 * Parallel websites that fit in the run's memory. Each website in flight holds up to 10 pages of HTML
 * (measured ~6-8 MB at peak) on top of a ~100 MB baseline, so 256 MB fits about 12 and 512 MB fits 30.
 */
export function concurrencyForMemory(requested, memoryMbytes) {
    const mb = Number(memoryMbytes);
    if (!Number.isFinite(mb) || mb <= 0) return requested;
    return Math.max(1, Math.min(requested, Math.floor((mb - 130) / 10)));
}

/** "Example.com/shop" -> URL("https://example.com/shop"). Returns null for values that are not public web addresses. */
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

export function normalizeInput(raw = {}) {
    const values = [];
    for (const key of ['websites', 'urls', 'domains', 'startUrls']) {
        const v = raw[key];
        if (v == null) continue;
        if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
        for (const item of v) values.push(typeof item === 'object' && item ? item.url : item);
    }
    if (values.length === 0) throw new InputError('Add at least one website to "websites".');

    const targets = [];
    const invalid = [];
    const seen = new Set();
    for (const value of values) {
        const url = toUrl(value);
        if (!url) {
            invalid.push(String(value));
            continue;
        }
        const key = url.href.replace(/\/$/, '').toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        targets.push({ input: String(value).trim(), url: url.href, hostname: url.hostname });
    }
    if (targets.length > MAX_WEBSITES) {
        throw new InputError(`At most ${MAX_WEBSITES} websites per run (got ${targets.length}). Split them into several runs.`);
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
        maxPagesPerSite: int('maxPagesPerSite', 5, 1, 10),
        includeEmails: bool('includeEmails', true),
        includePhones: bool('includePhones', true),
        sameDomainEmailsOnly: bool('sameDomainEmailsOnly', false),
        respectRobotsTxt: bool('respectRobotsTxt', true),
        maxConcurrency: int('maxConcurrency', 5, 1, 30),
    };
}
