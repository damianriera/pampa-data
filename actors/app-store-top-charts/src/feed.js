// Apple's official top charts feed (the RSS Feed Generator of Apple Marketing Tools):
// https://rss.marketingtools.apple.com/api/v2/<country>/apps/<chart>/<limit>/apps.json
// It answers up to 100 ranks for the top free and top paid iPhone apps in each storefront.

const BASE = 'https://rss.marketingtools.apple.com/api/v2';

export const feedUrl = (country, chart, limit) => `${BASE}/${country}/apps/${chart}/${limit}/apps.json`;

export function parseFeed(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('Apple\'s chart feed did not answer JSON.');
    }
    const feed = data?.feed;
    if (!feed || !Array.isArray(feed.results)) throw new Error('Unexpected answer from Apple\'s chart feed.');
    const updated = Date.parse(feed.updated);
    return {
        title: feed.title ?? null,
        updatedAt: Number.isNaN(updated) ? null : new Date(updated).toISOString(),
        entries: feed.results.filter((r) => r?.id).map((r, i) => ({
            rank: i + 1,
            appId: String(r.id),
            name: r.name ?? null,
            developer: r.artistName ?? null,
            releaseDate: r.releaseDate ?? null,
            url: r.url ?? null,
            iconUrl: r.artworkUrl100 ?? null,
        })),
    };
}
