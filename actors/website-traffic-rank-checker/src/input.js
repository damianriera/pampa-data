import { parse } from 'tldts';

export class InputError extends Error {}

export const MAX_DOMAINS = 100000;
export const MAX_HISTORY_MONTHS = 60;

/**
 * Turns "https://www.Example.co.uk/path?x=1" into the registrable domain "example.co.uk".
 * CrUX ranks origins (https://www.example.com); the index groups them by registrable domain, keeping
 * hosting suffixes such as github.io or blogspot.com apart (user.github.io is its own site).
 * Returns null when the value is not a public domain.
 */
export function toDomain(value) {
    if (typeof value !== 'string') return null;
    let s = value.trim().toLowerCase();
    if (!s) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//.test(s)) s = `http://${s}`;
    let hostname;
    try {
        hostname = new URL(s).hostname;
    } catch {
        return null;
    }
    const info = parse(hostname, { allowPrivateDomains: true });
    if (info.isIp) return null;
    if (info.domain && (info.isIcann || info.isPrivate)) return { domain: info.domain, hostname };
    // The host is itself a hosting suffix (github.io, hatenablog.jp): use its ICANN registrable domain.
    const icann = parse(hostname);
    if (!icann.domain || !icann.isIcann) return null;
    return { domain: icann.domain, hostname };
}

export function normalizeCountries(value) {
    if (value == null) return [];
    if (!Array.isArray(value)) throw new InputError('"countries" must be a list of two-letter country codes.');
    const out = [];
    for (const v of value) {
        const cc = String(v).trim().toLowerCase();
        if (!cc) continue;
        if (!/^[a-z]{2}$/.test(cc)) throw new InputError(`"${v}" is not a two-letter country code (for example us, gb, ar).`);
        const code = cc === 'uk' ? 'gb' : cc;
        if (!out.includes(code)) out.push(code);
    }
    return out;
}

export function normalizeInput(raw = {}) {
    const values = [];
    for (const key of ['domains', 'urls']) {
        const v = raw[key];
        if (v == null) continue;
        if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
        for (const item of v) {
            // Accept plain strings and the { url } objects Apify's requestListSources editor produces.
            values.push(typeof item === 'object' && item ? item.url : item);
        }
    }
    if (values.length === 0) throw new InputError('Add at least one domain or URL to "domains".');

    const targets = [];
    const invalid = [];
    const seen = new Set();
    for (const value of values) {
        const parsed = toDomain(value);
        if (!parsed) {
            invalid.push(String(value));
            continue;
        }
        if (seen.has(parsed.domain)) continue;
        seen.add(parsed.domain);
        targets.push({ input: String(value).trim(), ...parsed });
    }
    if (targets.length > MAX_DOMAINS) {
        throw new InputError(`At most ${MAX_DOMAINS} domains per run (got ${targets.length}). Split them into several runs.`);
    }

    let historyMonths = raw.historyMonths ?? 12;
    if (!Number.isInteger(historyMonths) || historyMonths < 1 || historyMonths > MAX_HISTORY_MONTHS) {
        throw new InputError(`"historyMonths" must be a whole number from 1 to ${MAX_HISTORY_MONTHS}.`);
    }

    const bool = (v, d) => (v === undefined || v === null ? d : Boolean(v));
    return {
        targets,
        invalid,
        historyMonths,
        countries: normalizeCountries(raw.countries),
        allCountries: bool(raw.allCountries, false),
        includeTrancoRank: bool(raw.includeTrancoRank, true),
        includeOrigins: bool(raw.includeOrigins, true),
    };
}
