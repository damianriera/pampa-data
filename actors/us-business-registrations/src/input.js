import { CATEGORIES } from './types.js';
import { STATES, STATE_CODES } from './states.js';

export class InputError extends Error {}

export const MAX_PER_STATE = 100000;
export const DEFAULT_LOOKBACK_DAYS = 7;
const MAX_KEYWORDS = 50;
const MAX_PLACES = 200;

const strings = (raw, key) => {
    const v = raw[key];
    if (v == null || v === '') return [];
    const list = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[\n,]/) : null;
    if (!list) throw new InputError(`"${key}" must be a list.`);
    return list.filter((x) => typeof x === 'string' || typeof x === 'number').map((x) => String(x).trim()).filter(Boolean);
};
const unique = (list) => [...new Set(list)];
const bool = (raw, key, def) => {
    const v = raw[key];
    if (v == null) return def;
    if (typeof v !== 'boolean') throw new InputError(`"${key}" must be true or false.`);
    return v;
};

const STATE_NAMES = Object.fromEntries(STATE_CODES.map((c) => [STATES[c].name.toUpperCase(), c]));

function parseState(s) {
    const u = s.toUpperCase();
    if (STATES[u]) return u;
    if (STATE_NAMES[u]) return STATE_NAMES[u];
    throw new InputError(`"${s}" is not a supported state. Use ${STATE_CODES.join(', ')}.`);
}

const isoDay = (d) => d.toISOString().slice(0, 10);
export function addDays(dayString, n) {
    const d = new Date(`${dayString}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return isoDay(d);
}

/** "2026-12-01", "7 days", "2 weeks", "3 months" or "today" to YYYY-MM-DD (UTC). */
export function parseDay(text, key, today) {
    const s = String(text).trim().toLowerCase();
    if (!s) return null;
    if (s === 'today') return today;
    if (s === 'yesterday') return addDays(today, -1);
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
        const d = new Date(`${s}T00:00:00Z`);
        if (Number.isNaN(d.getTime()) || isoDay(d) !== s) throw new InputError(`"${key}" is not a real date: ${text}.`);
        return s;
    }
    const rel = s.match(/^(\d{1,4})\s*(day|days|d|week|weeks|w|month|months|m|year|years|y)(\s+ago)?$/);
    if (rel) {
        const n = Number(rel[1]);
        const unit = rel[2][0];
        if (unit === 'd') return addDays(today, -n);
        if (unit === 'w') return addDays(today, -7 * n);
        const d = new Date(`${today}T00:00:00Z`);
        if (unit === 'm') d.setUTCMonth(d.getUTCMonth() - n);
        else d.setUTCFullYear(d.getUTCFullYear() - n);
        return isoDay(d);
    }
    throw new InputError(`"${key}" must be a date like 2026-12-01 or a period like "7 days", "2 weeks" or "3 months" (got "${text}").`);
}

export function normalizeInput(raw = {}, { now = new Date() } = {}) {
    const today = isoDay(now);
    const states = unique((raw.states == null ? STATE_CODES : strings(raw, 'states')).map(parseState));
    if (!states.length) throw new InputError(`Pick at least one state: ${STATE_CODES.join(', ')}.`);

    const nameKeywords = unique(strings(raw, 'nameKeywords').map((k) => k.replace(/[%]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase()).filter(Boolean));
    if (nameKeywords.length > MAX_KEYWORDS) throw new InputError(`At most ${MAX_KEYWORDS} name keywords (got ${nameKeywords.length}).`);
    const short = nameKeywords.filter((k) => k.length < 2);
    if (short.length) throw new InputError(`Name keywords need at least 2 characters (got ${short.join(', ')}).`);

    const cities = unique(strings(raw, 'cities').map((c) => c.replace(/\s+/g, ' ').toUpperCase()));
    if (cities.length > MAX_PLACES) throw new InputError(`At most ${MAX_PLACES} cities (got ${cities.length}).`);
    const zipCodes = unique(strings(raw, 'zipCodes'));
    if (zipCodes.length > MAX_PLACES) throw new InputError(`At most ${MAX_PLACES} ZIP codes (got ${zipCodes.length}).`);
    const badZip = zipCodes.filter((z) => !/^\d{3,5}$/.test(z));
    if (badZip.length) throw new InputError(`ZIP codes must be 3 to 5 digits; 3 or 4 digits match every ZIP code that starts with them (got ${badZip.join(', ')}).`);

    let registeredFrom = raw.registeredFrom == null || raw.registeredFrom === '' ? null : parseDay(raw.registeredFrom, 'registeredFrom', today);
    const registeredTo = raw.registeredTo == null || raw.registeredTo === '' ? today : parseDay(raw.registeredTo, 'registeredTo', today);
    // Without any filter the run would read millions of old companies; default to the last week of new registrations.
    if (!registeredFrom && !nameKeywords.length && !cities.length && !zipCodes.length) registeredFrom = addDays(today, -DEFAULT_LOOKBACK_DAYS);
    if (registeredFrom && registeredFrom > registeredTo) throw new InputError(`"registeredFrom" (${registeredFrom}) is after "registeredTo" (${registeredTo}).`);

    const entityCategories = unique(strings(raw, 'entityCategories').map((c) => {
        const hit = CATEGORIES.find((x) => x.toLowerCase() === c.toLowerCase());
        if (!hit) throw new InputError(`Unknown entity category "${c}". Use ${CATEGORIES.join(', ')}.`);
        return hit;
    }));

    const maxResultsPerState = raw.maxResultsPerState ?? 500;
    if (!Number.isInteger(maxResultsPerState) || maxResultsPerState < 1 || maxResultsPerState > MAX_PER_STATE) {
        throw new InputError(`"maxResultsPerState" must be a whole number from 1 to ${MAX_PER_STATE}.`);
    }

    const stateKey = String(raw.stateKey ?? 'default').trim() || 'default';
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(stateKey)) throw new InputError('"stateKey" may use only letters, digits, - and _ (at most 40 characters).');

    const appToken = raw.socrataAppToken == null ? '' : String(raw.socrataAppToken).trim();

    return {
        states,
        registeredFrom,
        registeredTo,
        nameKeywords,
        entityCategories,
        includeForeign: bool(raw, 'includeForeign', true),
        activeOnly: bool(raw, 'activeOnly', true),
        cities,
        zipCodes,
        maxResultsPerState,
        onlyNew: bool(raw, 'onlyNew', false),
        stateKey,
        appToken,
    };
}
