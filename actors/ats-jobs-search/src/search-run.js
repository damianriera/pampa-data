import { Actor } from 'apify';

import { openIndexReader } from './index-store.js';
import { ALERTS_STORE, alertKey, SeenJobs } from './alerts.js';
import { buildMatcher, expandJob, jobKey, NewestFirst } from './search.js';

const HOUR = 3600000;

export async function searchIndex(input, reader, { now = Date.now(), log, seen = null } = {}) {
    const meta = await reader.getMeta();
    if (!meta?.shards?.length) throw new Error('The jobs index is not available right now. Please try again in a few minutes.');
    const filters = buildMatcher(input, now);
    // Jobs returned by an earlier run are skipped before the newest-first cut, so they never crowd out new ones.
    const matches = seen ? (row) => filters(row) && !seen.has(jobKey(row)) : filters;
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
    let seen = null;
    let alertStore = null;
    let alertRecordKey = null;
    if (input.onlyNewJobs) {
        alertStore = await Actor.openKeyValueStore(ALERTS_STORE);
        alertRecordKey = alertKey(input);
        seen = new SeenJobs(await alertStore.getValue(alertRecordKey));
        log.info(seen.isFirstRun
            ? `Only new jobs: first run for these filters (memory "${alertRecordKey}"), so every match counts as new.`
            : `Only new jobs: skipping ${seen.size} job(s) returned by earlier runs with these filters (memory "${alertRecordKey}").`);
    }
    const { meta, scanned, matched, rows } = await searchIndex(input, reader, { log, seen });
    const ageHours = (Date.now() - Date.parse(meta.updatedAt)) / HOUR;
    if (ageHours > 36) log.warning(`The index was last refreshed ${Math.round(ageHours)} hours ago.`);

    let saved = 0;
    let chargeLimitReached = false;
    for (let i = 0; i < rows.length && !chargeLimitReached; i += 500) {
        const chunk = rows.slice(i, i + 500).map((r) => expandJob(r, meta.updatedAt));
        const res = await Actor.pushData(chunk);
        saved += chunk.length;
        if (seen) for (const job of chunk) seen.add(jobKey(job));
        if (res?.eventChargeLimitReached) {
            chargeLimitReached = true;
            log.warning('Reached the maximum cost you set for this run. Stopping early; the jobs saved so far are in the dataset.');
        }
    }
    if (seen) await alertStore.setValue(alertRecordKey, seen.toRecord());
    const summary = {
        indexUpdatedAt: meta.updatedAt,
        jobsInIndex: scanned,
        companiesInIndex: meta.companies ?? null,
        matched,
        saved,
        cappedByMaxResults: matched > rows.length,
        ...(seen ? { onlyNewJobs: true, alertMemoryStore: ALERTS_STORE, alertMemoryKey: alertRecordKey, rememberedJobs: seen.size } : {}),
    };
    await Actor.setValue('SUMMARY', summary);
    log.info(`Done: ${matched} job(s) match, ${saved} saved (newest first). Index updated ${meta.updatedAt}.`);
}
