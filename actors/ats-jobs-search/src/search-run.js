import { Actor } from 'apify';

import { openIndexReader } from './index-store.js';
import { buildMatcher, expandJob, NewestFirst } from './search.js';

const HOUR = 3600000;

export async function searchIndex(input, reader, { now = Date.now(), log } = {}) {
    const meta = await reader.getMeta();
    if (!meta?.shards?.length) throw new Error('The jobs index is not available right now. Please try again in a few minutes.');
    const matches = buildMatcher(input, now);
    const best = new NewestFirst(input.maxResults);
    let scanned = 0;
    for (const shard of meta.shards) {
        scanned += await reader.scanShard(shard.key, (row) => {
            if (matches(row)) best.add(row);
        });
        if (shard === meta.shards.at(-1) || scanned % 50000 < shard.jobs) log?.info(`Searched ${scanned} of ${meta.jobs} jobs, ${best.matched} match so far.`);
    }
    return { meta, scanned, matched: best.matched, rows: best.result() };
}

export async function runSearch(input, log) {
    const reader = openIndexReader();
    const { meta, scanned, matched, rows } = await searchIndex(input, reader, { log });
    const ageHours = (Date.now() - Date.parse(meta.updatedAt)) / HOUR;
    if (ageHours > 36) log.warning(`The index was last refreshed ${Math.round(ageHours)} hours ago.`);

    let saved = 0;
    let chargeLimitReached = false;
    for (let i = 0; i < rows.length && !chargeLimitReached; i += 500) {
        const chunk = rows.slice(i, i + 500).map((r) => expandJob(r, meta.updatedAt));
        const res = await Actor.pushData(chunk);
        saved += chunk.length;
        if (res?.eventChargeLimitReached) {
            chargeLimitReached = true;
            log.warning('Reached the maximum cost you set for this run. Stopping early; the jobs saved so far are in the dataset.');
        }
    }
    const summary = {
        indexUpdatedAt: meta.updatedAt,
        jobsInIndex: scanned,
        companiesInIndex: meta.companies ?? null,
        matched,
        saved,
        cappedByMaxResults: matched > rows.length,
    };
    await Actor.setValue('SUMMARY', summary);
    log.info(`Done: ${matched} job(s) match, ${saved} saved (newest first). Index updated ${meta.updatedAt}.`);
}
