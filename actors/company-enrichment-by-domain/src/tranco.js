// Client for the Tranco research list (https://tranco-list.eu), a public, daily ranking of the
// top 1 million sites built from Chrome UX Report, Cloudflare Radar, Cisco Umbrella, Majestic and
// Farsight data. Free to use with attribution. Copied from the Website Popularity Rank Checker Actor.

import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';

export const TRANCO = 'https://tranco-list.eu';
const USER_AGENT = 'pampa-data-company-enrichment/0.1 (+https://apify.com/pampa-data)';

export class HttpError extends Error {
    constructor(status, url) {
        super(`HTTP ${status} for ${url}`);
        this.status = status;
    }
}

async function getJson(url, fetchImpl) {
    const res = await fetchImpl(url, { headers: { 'user-agent': USER_AGENT, accept: 'application/json' } });
    if (!res.ok) throw new HttpError(res.status, url);
    return res.json();
}

/** Metadata of the latest daily list: { listId, createdOn, downloadUrl }. */
export async function getLatestList(fetchImpl = fetch) {
    const d = await getJson(`${TRANCO}/api/lists/date/latest`, fetchImpl);
    if (!d?.list_id || !d.available) throw new Error('Tranco has no list available right now.');
    return {
        listId: d.list_id,
        createdOn: d.created_on?.slice(0, 10) ?? null,
        downloadUrl: d.download ?? `${TRANCO}/download/${d.list_id}/1000000`,
    };
}

/**
 * Streams a "rank,domain" CSV and keeps only the domains in `wanted`, so memory stays small
 * however long the list is. `lines` is any async iterable of lines.
 */
export async function ranksFromLines(lines, wanted) {
    const found = new Map();
    for await (const line of lines) {
        const comma = line.indexOf(',');
        if (comma < 1) continue;
        const domain = line.slice(comma + 1).trim().toLowerCase();
        if (!wanted.has(domain)) continue;
        found.set(domain, Number(line.slice(0, comma)));
        if (found.size === wanted.size) break;
    }
    return found;
}

export async function downloadRanks(downloadUrl, wanted, fetchImpl = fetch) {
    const res = await fetchImpl(downloadUrl, { headers: { 'user-agent': USER_AGENT } });
    if (!res.ok) throw new HttpError(res.status, downloadUrl);
    const lines = createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity });
    try {
        return await ranksFromLines(lines, wanted);
    } finally {
        lines.close();
        res.body.cancel?.().catch(() => {});
    }
}

export function tierOf(rank) {
    if (!rank) return 'Not in top 1M';
    if (rank <= 100) return 'Top 100';
    if (rank <= 1000) return 'Top 1K';
    if (rank <= 10000) return 'Top 10K';
    if (rank <= 100000) return 'Top 100K';
    return 'Top 1M';
}
