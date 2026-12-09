const at = (o, ...path) => path.reduce((a, k) => (a == null ? undefined : a[k]), o);
const str = (v) => (typeof v === 'string' && v.trim() ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const round = (n, d) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);
const isoFromSeconds = (s) => (typeof s === 'number' && s > 0 ? new Date(s * 1000).toISOString() : null);

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Play descriptions are small HTML snippets (<br>, <b>, links); this returns plain text. */
export function htmlToText(html) {
    if (typeof html !== 'string') return null;
    const text = html
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
            if (e[0] === '#') {
                const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
                return Number.isFinite(code) ? String.fromCodePoint(code) : m;
            }
            return ENTITIES[e.toLowerCase()] ?? m;
        })
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    return text || null;
}

const image = (node) => str(at(node, 3, 2));

/** Developer id: the number in [68][2], or the name in the developer page link. */
function developerInfo(d) {
    const link = str(at(d, 68, 1, 4, 2));
    const numericId = str(at(d, 68, 2));
    const url = link ? new URL(link, 'https://play.google.com').toString() : null;
    return { developer: str(at(d, 68, 0)) ?? str(at(d, 37, 0)), developerId: numericId, developerUrl: url };
}

/**
 * One clean row from the app details array of a Play details page. Field names follow our
 * Apple App Store Scraper where the meaning is the same, so the two datasets can be merged.
 * The developer's e-mail and postal address are left out on purpose (often a private person's).
 */
export function toApp(d, { country, language, includeDescription = true, includeScreenshots = true } = {}) {
    const appId = at(d, 77, 0);
    const priceNode = at(d, 57, 0, 0, 0, 0, 1, 0);
    const micros = num(at(priceNode, 0));
    const price = micros == null ? null : round(micros / 1e6, 2);
    const histogram = at(d, 51, 1);
    const genres = (at(d, 79, 0) ?? []).map((g) => ({ name: str(at(g, 0)), id: str(at(g, 2)) })).filter((g) => g.name);
    const version = str(at(d, 140, 0, 0, 0));
    const android = at(d, 140, 1, 1, 0, 0);
    const installs = at(d, 13);
    const row = {
        appId,
        name: str(at(d, 0, 0)),
        url: `https://play.google.com/store/apps/details?id=${appId}`,
        platform: 'android',
        ...developerInfo(d),
        developerWebsite: str(at(d, 69, 0, 5, 2)),
        privacyPolicyUrl: str(at(d, 99, 0, 5, 2)),
        price,
        currency: str(at(priceNode, 1)),
        formattedPrice: price === 0 ? 'Free' : str(at(priceNode, 2)),
        isFree: price === 0,
        offersInAppPurchases: Boolean(at(d, 19)),
        inAppPurchasePriceRange: str(at(d, 19, 0)),
        containsAds: Boolean(at(d, 48)),
        rating: round(num(at(d, 51, 0, 1)), 2),
        ratingCount: num(at(d, 51, 2, 1)),
        reviewCount: num(at(d, 51, 3, 1)),
        ratingHistogram: Array.isArray(histogram)
            ? { 1: num(at(histogram, 1, 1)), 2: num(at(histogram, 2, 1)), 3: num(at(histogram, 3, 1)), 4: num(at(histogram, 4, 1)), 5: num(at(histogram, 5, 1)) }
            : null,
        installs: str(at(installs, 0)),
        minInstalls: num(at(installs, 1)),
        installsEstimate: num(at(installs, 2)),
        version: version ?? 'Varies with device',
        minimumAndroidVersion: str(at(android, 1)),
        minimumSdk: num(at(android, 0)),
        targetSdk: num(at(d, 140, 1, 0, 0, 0)),
        releaseDate: isoFromSeconds(at(d, 10, 1, 0)),
        currentVersionReleaseDate: isoFromSeconds(at(d, 145, 0, 1, 0)),
        primaryGenre: genres[0]?.name ?? null,
        primaryGenreId: genres[0]?.id ?? null,
        genres: genres.map((g) => g.name),
        contentRating: str(at(d, 9, 0)),
        contentRatingNotes: str(at(d, 9, 2, 1)),
        chartBadge: str(at(d, 58, 0)) ? `${str(at(d, 58, 2)) ?? ''} ${at(d, 58, 0)}`.trim() : null,
        iconUrl: image(at(d, 95, 0)),
        headerImageUrl: image(at(d, 96, 0)),
        videoUrl: str(at(d, 100, 0, 0, 3, 2)),
        summary: str(at(d, 73, 0, 1)),
        country,
        language,
    };
    if (includeScreenshots) row.screenshotUrls = (at(d, 78, 0) ?? []).map(image).filter(Boolean);
    if (includeDescription) {
        row.description = htmlToText(at(d, 72, 0, 1));
        row.releaseNotes = htmlToText(at(d, 144, 1, 1));
    }
    return row;
}
