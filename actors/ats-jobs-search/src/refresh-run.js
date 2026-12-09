import { readFile } from 'node:fs/promises';

import { Actor, log } from 'apify';

import { INDEX_STORE_NAME, IndexWriter } from './index-store.js';
import { compactJob, CRAWL, crawlBoards, keepPrevious, pickBoards } from './refresh.js';
import { decodeShard, META_KEY } from './index-format.js';

/** Apify user id of pampa-data. The refresh writes the shared index, so it only runs on that account. */
export const OWNER_USER_ID = 'qDycp8puBwLusHGJ4';

/** Bundled company list plus any boards added later in the store's EXTRA_BOARDS record, without duplicates. */
export async function loadBoards(store, { limitPerAts } = {}) {
    const bundled = JSON.parse(await readFile(new URL('../data/companies.json', import.meta.url), 'utf8'));
    const extra = (await store.getValue('EXTRA_BOARDS')) ?? {};
    const out = {};
    for (const ats of Object.keys(bundled)) {
        const all = [...new Set([...(bundled[ats] ?? []), ...(extra[ats] ?? [])].map((s) => String(s).toLowerCase()))];
        out[ats] = limitPerAts ? all.slice(0, limitPerAts) : all;
    }
    return out;
}

export async function runRefresh(raw) {
    const env = Actor.getEnv();
    if (Actor.isAtHome() && env.userId !== OWNER_USER_ID) {
        await Actor.fail('The index refresh only runs on the pampa-data account. Run a search instead.');
        return;
    }
    const store = await Actor.openKeyValueStore(INDEX_STORE_NAME);
    const boards = await loadBoards(store, { limitPerAts: raw.limitPerAts });
    const limits = Object.fromEntries(Object.entries(CRAWL).map(([ats, c]) => [ats, c.maxBoardsPerRun]));
    const { picked, nextRotation } = pickBoards(boards, (await store.getValue('ROTATION')) ?? {}, limits);
    const generation = Date.now().toString(36);
    const writer = new IndexWriter(store, generation);
    const startedAt = new Date().toISOString();
    log.info(`Refreshing the index: ${Object.entries(picked).map(([a, b]) => `${b.length} of ${boards[a].length} ${a}`).join(', ')} boards.`);

    const answered = new Set();
    const { stats, failed } = await crawlBoards(picked, {
        onBoard: ({ ats, slug }, jobs) => {
            answered.add(`${ats}:${slug}`);
            return writer.add(jobs.map((j) => ({ ...compactJob(j), seenAt: startedAt })));
        },
        onGone: ({ ats, slug }) => { answered.add(`${ats}:${slug}`); },
        log: (m) => log.info(m),
    });

    // Keep jobs of boards this run did not reach (rolling slice or a temporary error) from the previous index.
    const previous = await store.getValue(META_KEY);
    const listed = new Set(Object.entries(boards).flatMap(([ats, slugs]) => slugs.map((s) => `${ats}:${s}`)));
    let carried = 0;
    for (const shard of previous?.shards ?? []) {
        const rows = decodeShard(await store.getValue(shard.key));
        const keep = rows.filter((r) => keepPrevious(r, { answered, listed, now: Date.now() }));
        carried += keep.length;
        await writer.add(keep);
    }
    await writer.flush();
    log.info(`Fetched ${writer.total - carried} jobs, kept ${carried} from the previous index.`);

    if (writer.total === 0 || (previous?.jobs && writer.total < previous.jobs * 0.5)) {
        // Something is wrong (network, blocked source): keep serving the previous index.
        await Actor.fail(`Refresh found ${writer.total} jobs (previous index ${previous?.jobs ?? 0}); keeping the previous index.`);
        return;
    }
    const meta = {
        updatedAt: new Date().toISOString(),
        startedAt,
        generation,
        jobs: writer.total,
        carriedOver: carried,
        companies: writer.companies(),
        shards: writer.shards,
        sources: stats,
    };
    await store.setValue(META_KEY, meta);
    await store.setValue('ROTATION', { ...((await store.getValue('ROTATION')) ?? {}), ...nextRotation });
    await store.setValue('FAILED_BOARDS', failed);

    // Drop the shards of older generations once the new META points at the new ones.
    const keep = new Set(writer.shards.map((s) => s.key));
    const old = [];
    await store.forEachKey(async (key) => {
        if (key.startsWith('jobs-') && !keep.has(key)) old.push(key);
    });
    // Give searches that started on the old META a few minutes to finish reading.
    if (old.length && Actor.isAtHome()) await new Promise((r) => setTimeout(r, 5 * 60 * 1000));
    for (const key of old) await store.setValue(key, null);

    log.info(`Index refreshed: ${writer.total} jobs in ${writer.shards.length} shard(s); ${failed.length} board(s) failed.`);
    await Actor.setValue('OUTPUT', meta);
}
