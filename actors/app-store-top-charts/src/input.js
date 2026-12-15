export class InputError extends Error {}

export const CHARTS = {
    'top-free': 'Top free apps',
    'top-paid': 'Top paid apps',
};
export const MAX_COUNTRIES = 175;
export const MAX_RANK = 100;
export const MAX_APPS = 500;

const strings = (raw, key) => {
    const v = raw[key];
    if (v == null) return [];
    if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
    return v.filter((x) => typeof x === 'string' || typeof x === 'number').map((x) => String(x).trim()).filter(Boolean);
};

const unique = (list) => [...new Set(list)];

/** A numeric App Store id or an App Store URL (apps.apple.com/us/app/name/id284882215). */
export function parseAppId(text) {
    const s = String(text).trim();
    const fromUrl = s.match(/apple\.com\/.*?\bid(\d{5,12})(?:\D|$)/i);
    if (fromUrl) return fromUrl[1];
    const bare = s.match(/^(?:id)?(\d{5,12})$/i);
    if (bare) return bare[1];
    throw new InputError(`"${text}" is not an App Store app URL or numeric app id (bundle ids are not shown in the charts).`);
}

const bool = (raw, key, def) => {
    const v = raw[key];
    if (v == null) return def;
    if (typeof v !== 'boolean') throw new InputError(`"${key}" must be true or false.`);
    return v;
};

export function normalizeInput(raw = {}) {
    const countries = unique((raw.countries == null ? ['us'] : strings(raw, 'countries')).map((c) => c.toLowerCase()));
    if (!countries.length) throw new InputError('Add at least one country, for example us.');
    if (countries.length > MAX_COUNTRIES) throw new InputError(`At most ${MAX_COUNTRIES} countries per run (got ${countries.length}).`);
    const bad = countries.filter((c) => !/^[a-z]{2}$/.test(c));
    if (bad.length) throw new InputError(`Country codes must be two letters like us, gb, ar or de (got ${bad.join(', ')}).`);

    const charts = unique((raw.charts == null ? Object.keys(CHARTS) : strings(raw, 'charts')).map((c) => c.toLowerCase()));
    if (!charts.length) throw new InputError('Pick at least one chart: top-free or top-paid.');
    const badChart = charts.filter((c) => !CHARTS[c]);
    if (badChart.length) throw new InputError(`Unknown chart ${badChart.join(', ')}. Use ${Object.keys(CHARTS).join(' or ')}.`);

    const maxRank = raw.maxRank ?? 100;
    if (!Number.isInteger(maxRank) || maxRank < 1 || maxRank > MAX_RANK) throw new InputError(`"maxRank" must be a whole number from 1 to ${MAX_RANK}.`);

    const categories = unique(strings(raw, 'categories').map((c) => c.toLowerCase()));
    const apps = unique(strings(raw, 'apps').map(parseAppId));
    if (apps.length > MAX_APPS) throw new InputError(`At most ${MAX_APPS} apps to track (got ${apps.length}).`);

    // A category filter needs the app details (Apple's chart feed has no category for apps).
    const includeAppDetails = bool(raw, 'includeAppDetails', true) || categories.length > 0;

    const stateKey = String(raw.stateKey ?? 'default').trim() || 'default';
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(stateKey)) throw new InputError('"stateKey" may use only letters, digits, - and _ (at most 40 characters).');

    return {
        countries,
        charts,
        maxRank,
        categories,
        apps,
        includeAppDetails,
        compareWithPreviousRun: bool(raw, 'compareWithPreviousRun', true),
        stateKey,
    };
}
