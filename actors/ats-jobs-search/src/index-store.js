import { Actor } from 'apify';

import { fetchJson, HttpError } from './http.js';
import { decodeShard, encodeShard, META_KEY, scanShardStream, SHARD_SIZE, shardKey } from './index-format.js';

/** Named key-value store on the pampa-data account that holds the shared index (readable by anyone with its id). */
export const INDEX_STORE_NAME = 'ats-jobs-index';
export const INDEX_STORE_ID = process.env.ATS_INDEX_STORE_ID || '9iCUemehhc26bMMW4';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Reads the index over the public Apify API on the platform, or from local storage when developing. */
export function openIndexReader({ remote = Actor.isAtHome() || process.env.ATS_INDEX_REMOTE === '1', storeId = INDEX_STORE_ID } = {}) {
    if (remote) {
        const base = `https://api.apify.com/v2/key-value-stores/${storeId}/records`;
        return {
            getMeta: () => fetchJson(`${base}/${META_KEY}`),
            async scanShard(key, onRow) {
                for (let attempt = 0; ; attempt++) {
                    let count = 0;
                    try {
                        const res = await fetch(`${base}/${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(120000) });
                        if (!res.ok) throw new HttpError(res.status, key);
                        // Rows are only handed over once the whole shard has been read, so a retry never repeats any.
                        const rows = [];
                        count = await scanShardStream(res.body, (r) => rows.push(r));
                        for (const r of rows) onRow(r);
                        return count;
                    } catch (err) {
                        if (attempt >= 4 || (err.status && err.status < 500 && err.status !== 429)) throw err;
                        await sleep(1000 * 2 ** attempt);
                    }
                }
            },
        };
    }
    let store;
    const open = async () => (store ??= await Actor.openKeyValueStore(INDEX_STORE_NAME));
    return {
        getMeta: async () => (await open()).getValue(META_KEY),
        async scanShard(key, onRow) {
            const rows = decodeShard(await (await open()).getValue(key));
            rows.forEach(onRow);
            return rows.length;
        },
    };
}

/** Collects jobs and writes full shards as they fill, so the refresh never holds the whole index in memory. */
export class IndexWriter {
    constructor(store, generation) {
        this.store = store;
        this.generation = generation;
        this.buffer = [];
        this.shards = [];
        this.total = 0;
        this.boards = new Set();
    }

    /** Companies (boards with at least one job) per ATS. */
    companies() {
        const out = {};
        for (const key of this.boards) {
            const ats = key.slice(0, key.indexOf(':'));
            out[ats] = (out[ats] ?? 0) + 1;
        }
        return out;
    }

    async add(jobs) {
        for (const j of jobs) {
            this.boards.add(`${j.ats}:${j.boardSlug}`);
            this.buffer.push(j);
            if (this.buffer.length >= SHARD_SIZE) await this.flush();
        }
    }

    async flush() {
        if (!this.buffer.length) return;
        const key = shardKey(this.generation, this.shards.length + 1);
        const rows = this.buffer;
        this.buffer = [];
        const body = encodeShard(rows);
        await this.store.setValue(key, body, { contentType: 'application/gzip' });
        this.shards.push({ key, jobs: rows.length, bytes: body.length });
        this.total += rows.length;
    }
}
