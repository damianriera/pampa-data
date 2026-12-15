import { CHARTS } from './input.js';
import { feedUrl, parseFeed } from './feed.js';
import { lookupMany, toDetails } from './lookup.js';
import { compare } from './history.js';

const EMPTY_DETAILS = toDetails(null);

/**
 * Build the output rows for one country and chart.
 * Returns { rows, feed, droppedOut, notRanked, missingDetails }.
 */
export async function collectChart({ country, chart }, input, { feedClient, lookupClient, previous, scrapedAt }) {
    const feed = parseFeed(await feedClient.getText(feedUrl(country, chart, input.maxRank)));
    const entries = feed.entries.slice(0, input.maxRank);
    const { changes, droppedOut } = input.compareWithPreviousRun ? compare(entries, previous, input.maxRank) : { changes: new Map(), droppedOut: [] };

    let selected = entries;
    if (input.apps.length) {
        const wanted = new Set(input.apps);
        selected = selected.filter((e) => wanted.has(e.appId));
    }

    let details = new Map();
    if (input.includeAppDetails && selected.length) {
        details = await lookupMany(lookupClient, selected.map((e) => e.appId), country);
    }

    if (input.categories.length) {
        const cats = new Set(input.categories);
        selected = selected.filter((e) => {
            const d = details.get(e.appId);
            return d && [d.primaryGenreName, ...(d.genres ?? [])].some((g) => g && cats.has(g.toLowerCase()));
        });
    }

    const rows = selected.map((e, i) => {
        const row = {
            country,
            chart,
            chartTitle: CHARTS[chart],
            rank: e.rank,
            ...(input.categories.length ? { categoryRank: i + 1 } : {}),
            ...(input.compareWithPreviousRun ? changes.get(e.appId) : {}),
            appId: e.appId,
            name: e.name,
            developer: e.developer,
            releaseDate: e.releaseDate,
            url: e.url,
            iconUrl: e.iconUrl,
        };
        if (input.includeAppDetails) Object.assign(row, details.has(e.appId) ? toDetails(details.get(e.appId)) : EMPTY_DETAILS);
        row.chartUpdatedAt = feed.updatedAt;
        row.scrapedAt = scrapedAt;
        return row;
    });

    const ranked = new Set(entries.map((e) => e.appId));
    return {
        rows,
        entries,
        feed,
        droppedOut,
        notRanked: input.apps.filter((id) => !ranked.has(id)),
        missingDetails: input.includeAppDetails ? selected.filter((e) => !details.has(e.appId)).map((e) => e.appId) : [],
    };
}
