export class InputError extends Error {}

export const MAX_APPS = 10000;
export const MAX_DEVELOPERS = 200;
export const MAX_CATEGORIES = 100;
export const MAX_COUNTRIES = 20;

const PACKAGE_RE = /^[a-zA-Z][\w]*(\.[\w]+)+$/;

const strings = (raw, key) => {
    const v = raw[key];
    if (v == null) return [];
    if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
    return v.filter((x) => typeof x === 'string' || typeof x === 'number').map((x) => String(x).trim()).filter(Boolean);
};

const unique = (list, key = (x) => x) => {
    const seen = new Set();
    return list.filter((x) => {
        const k = key(x);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
};

const queryParam = (text, name) => {
    try {
        return new URL(text).searchParams.get(name);
    } catch {
        return null;
    }
};

/** An app: a Play Store URL (play.google.com/store/apps/details?id=com.spotify.music) or a package name. */
export function parseAppRef(text) {
    const s = text.trim();
    if (/^https?:\/\//i.test(s)) {
        const id = /play\.google\.com\/store\/apps\/details/i.test(s) ? queryParam(s, 'id') : null;
        if (id && PACKAGE_RE.test(id)) return id;
        throw new InputError(`"${text}" is not a Google Play app link (https://play.google.com/store/apps/details?id=...).`);
    }
    if (PACKAGE_RE.test(s)) return s;
    throw new InputError(`"${text}" is not a Google Play app link or package name like com.spotify.music.`);
}

/**
 * A developer: a developer page URL by name (store/apps/developer?id=Spotify+AB) or by number
 * (store/apps/dev?id=5700313618786177705), a numeric developer id, or the developer name as shown on Play.
 */
export function parseDeveloperRef(text) {
    const s = text.trim();
    if (/^https?:\/\//i.test(s)) {
        const id = queryParam(s, 'id');
        if (id && /play\.google\.com\/store\/apps\/dev\?/i.test(s) && /^\d{5,25}$/.test(id)) return { type: 'id', value: id };
        if (id && /play\.google\.com\/store\/apps\/developer\?/i.test(s)) return { type: 'name', value: id.trim() };
        throw new InputError(`"${text}" is not a Google Play developer link (https://play.google.com/store/apps/developer?id=... or .../dev?id=...).`);
    }
    if (/^\d{10,25}$/.test(s)) return { type: 'id', value: s };
    if (s.length > 200) throw new InputError(`Developer names must be at most 200 characters ("${s.slice(0, 40)}...").`);
    return { type: 'name', value: s.replace(/\s+/g, ' ') };
}

/** A category: a code like GAME_PUZZLE or PRODUCTIVITY, or a category page URL. */
export function parseCategoryRef(text) {
    const s = text.trim();
    const fromUrl = s.match(/play\.google\.com\/store\/apps\/category\/([A-Za-z_]+)/);
    const code = (fromUrl ? fromUrl[1] : s).toUpperCase().replace(/[\s-]+/g, '_');
    if (/^[A-Z][A-Z_]{1,40}$/.test(code)) return code;
    throw new InputError(`"${text}" is not a Google Play category code (like GAME_PUZZLE or PRODUCTIVITY) or category link.`);
}

export function normalizeInput(raw = {}) {
    const apps = unique(strings(raw, 'apps').map(parseAppRef));
    const developers = unique(strings(raw, 'developers').map(parseDeveloperRef), (d) => `${d.type}:${d.value.toLowerCase()}`);
    const categories = unique(strings(raw, 'categories').map(parseCategoryRef));

    if (!apps.length && !developers.length && !categories.length) {
        throw new InputError('Add at least one app, developer or category.');
    }
    if (apps.length > MAX_APPS) throw new InputError(`At most ${MAX_APPS} apps per run (got ${apps.length}).`);
    if (developers.length > MAX_DEVELOPERS) throw new InputError(`At most ${MAX_DEVELOPERS} developers per run (got ${developers.length}).`);
    if (categories.length > MAX_CATEGORIES) throw new InputError(`At most ${MAX_CATEGORIES} categories per run (got ${categories.length}).`);

    const countriesRaw = raw.countries == null ? ['us'] : strings(raw, 'countries');
    const countries = unique(countriesRaw.map((c) => c.toLowerCase()));
    if (!countries.length) throw new InputError('Add at least one country, for example us.');
    if (countries.length > MAX_COUNTRIES) throw new InputError(`At most ${MAX_COUNTRIES} countries per run.`);
    const badCountry = countries.filter((c) => !/^[a-z]{2}$/.test(c));
    if (badCountry.length) throw new InputError(`Country codes must be two letters like us, gb, ar or de (got ${badCountry.join(', ')}).`);

    const language = String(raw.language ?? 'en').trim().replace('_', '-') || 'en';
    if (!/^[a-zA-Z]{2,3}(-[a-zA-Z]{2,4})?$/.test(language)) throw new InputError('"language" must look like en, es, pt-BR or zh-TW.');

    const maxApps = raw.maxAppsPerList ?? 50;
    if (!Number.isInteger(maxApps) || maxApps < 1 || maxApps > 200) {
        throw new InputError('"maxAppsPerList" must be a whole number from 1 to 200.');
    }

    return {
        apps,
        developers,
        categories,
        countries,
        language,
        maxAppsPerList: maxApps,
        includeDescription: Boolean(raw.includeDescription ?? true),
        includeScreenshots: Boolean(raw.includeScreenshots ?? true),
    };
}
