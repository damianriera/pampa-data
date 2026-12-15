// Apple's official iTunes Lookup API (https://performance-partners.apple.com/search-api), about 20 calls a minute.

export const LOOKUP_BATCH = 100;

export const lookupUrl = (ids, country) => `https://itunes.apple.com/lookup?${new URLSearchParams({ id: ids.join(','), country })}`;

const num = (v) => {
    const n = Number(v);
    return v == null || v === '' || Number.isNaN(n) ? null : n;
};
const round = (n, d) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

export function parseLookup(text) {
    const data = JSON.parse(text);
    if (!Array.isArray(data?.results)) throw new Error('Unexpected answer from the iTunes Lookup API.');
    const map = new Map();
    for (const r of data.results) {
        if (r.wrapperType === 'software' && r.trackId) map.set(String(r.trackId), r);
    }
    return map;
}

/** The detail fields added to a chart row. */
export function toDetails(r) {
    const price = num(r?.price);
    const size = num(r?.fileSizeBytes);
    return {
        bundleId: r?.bundleId ?? null,
        developerId: r?.artistId ?? null,
        price,
        currency: r?.currency ?? null,
        formattedPrice: r?.formattedPrice ?? null,
        rating: round(num(r?.averageUserRating), 2),
        ratingCount: num(r?.userRatingCount),
        primaryGenre: r?.primaryGenreName ?? null,
        genres: r?.genres ?? [],
        version: r?.version ?? null,
        currentVersionReleaseDate: r?.currentVersionReleaseDate ?? null,
        contentRating: r?.trackContentRating ?? r?.contentAdvisoryRating ?? null,
        fileSizeMB: round(size == null ? null : size / 1048576, 1),
        minimumOsVersion: r?.minimumOsVersion ?? null,
        sellerName: r?.sellerName ?? null,
        developerWebsite: r?.sellerUrl ?? null,
        iconUrl512: r?.artworkUrl512 ?? null,
    };
}

export async function lookupMany(client, ids, country) {
    const map = new Map();
    for (let i = 0; i < ids.length; i += LOOKUP_BATCH) {
        const part = parseLookup(await client.getText(lookupUrl(ids.slice(i, i + LOOKUP_BATCH), country)));
        for (const [k, v] of part) map.set(k, v);
    }
    return map;
}
