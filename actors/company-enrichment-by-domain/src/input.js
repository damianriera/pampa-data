import { parse } from 'tldts';

export class InputError extends Error {}

export const MAX_DOMAINS = 5000;

/**
 * "Example.com/shop", "https://www.example.co.uk" or an email address "info@example.com" ->
 * { url: "https://www.example.co.uk/", domain: "example.co.uk" }. Null for values that are not public websites.
 */
export function toTarget(value) {
    if (typeof value !== 'string') return null;
    let s = value.trim();
    if (!s) return null;
    // An email address or a bare "@domain" means the company at that domain.
    const at = /^[^\s@/]*@([^\s@/]+\.[^\s@/]+)$/.exec(s);
    if (at) s = at[1];
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
    let url;
    try {
        url = new URL(s);
    } catch {
        return null;
    }
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const info = parse(url.hostname);
    if (!info.domain || !info.isIcann || info.isIp) return null;
    if (/^(localhost|.*\.local|.*\.internal)$/i.test(url.hostname)) return null;
    url.hash = '';
    // A bare domain starts at the homepage; a full URL keeps its path (for companies on a sub-path of a group site).
    const explicitPath = url.pathname !== '/' || url.search;
    return { url: explicitPath ? url.href : `${url.origin}/`, domain: info.domain.toLowerCase(), hostname: url.hostname.toLowerCase() };
}

export function normalizeInput(raw = {}) {
    const values = [];
    for (const key of ['domains', 'websites', 'urls', 'startUrls']) {
        const v = raw[key];
        if (v == null) continue;
        if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
        for (const item of v) values.push(typeof item === 'object' && item ? item.url : item);
    }
    if (values.length === 0) throw new InputError('Add at least one company domain to "domains".');

    const targets = [];
    const invalid = [];
    const seen = new Set();
    for (const value of values) {
        const target = toTarget(value);
        if (!target) {
            invalid.push(String(value));
            continue;
        }
        const key = target.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        targets.push({ input: String(value).trim(), ...target });
    }
    if (targets.length > MAX_DOMAINS) {
        throw new InputError(`At most ${MAX_DOMAINS} domains per run (got ${targets.length}). Split them into several runs.`);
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
        maxPagesPerSite: int('maxPagesPerSite', 3, 1, 10),
        includeEmails: bool('includeEmails', true),
        includePhones: bool('includePhones', true),
        sameDomainEmailsOnly: bool('sameDomainEmailsOnly', false),
        includeTechStack: bool('includeTechStack', true),
        includeDns: bool('includeDns', true),
        includeWikidata: bool('includeWikidata', true),
        includePopularity: bool('includePopularity', true),
        respectRobotsTxt: bool('respectRobotsTxt', true),
        maxConcurrency: int('maxConcurrency', 5, 1, 30),
    };
}
