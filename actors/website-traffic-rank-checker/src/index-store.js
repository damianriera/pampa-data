// Reads the shared lookup index built by tools/build-index.mjs from the CrUX top lists.
// The index lives in a named key-value store on the pampa-data account, readable by anyone with its id:
// a META record plus 4096 gzipped TSV shards keyed by the first 12 bits of md5(domain).

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

import { parseLine } from './crux.js';

export const INDEX_STORE_ID = process.env.TR_INDEX_STORE_ID || 'oOgloCpjgBC95cHGx';
const USER_AGENT = 'pampa-data-website-traffic-rank-checker/0.1 (+https://apify.com/pampa-data)';

export class HttpError extends Error {
    constructor(status, url) {
        super(`HTTP ${status} for ${url}`);
        this.status = status;
    }
}

/**
 * Returns a Map domain -> record for the wanted domains found in a shard (gzipped or plain bytes).
 * Searches the raw bytes for "\n<domain>\t" instead of decoding and splitting the whole shard,
 * which keeps CPU and memory low at 256 MB (where an Actor gets only a small share of a CPU).
 */
export function lookupInShard(bytes, wanted) {
    const raw = Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength ?? bytes.length);
    const buf = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw;
    const found = new Map();
    for (const domain of wanted) {
        const needle = Buffer.from(`${domain}\t`);
        let at = buf.subarray(0, needle.length).equals(needle) ? 0 : -1;
        if (at === -1) {
            const hit = buf.indexOf(Buffer.from(`\n${domain}\t`));
            if (hit !== -1) at = hit + 1;
        }
        if (at === -1) continue;
        let end = buf.indexOf(0x0a, at);
        if (end === -1) end = buf.length;
        const rec = parseLine(buf.toString('utf8', at, end));
        if (rec) found.set(domain, rec);
    }
    return found;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Index reader. On the platform (or with TR_INDEX_REMOTE=1) it reads the public key-value store over
 * the Apify API; with TR_INDEX_DIR it reads shard files from a local folder (tests, development).
 */
export function openIndexReader({
    dir = process.env.TR_INDEX_DIR,
    storeId = INDEX_STORE_ID,
    fetchImpl = fetch,
    sleepImpl = sleep,
} = {}) {
    if (dir) {
        return {
            getMeta: async () => JSON.parse(await readFile(join(dir, 'META.json'), 'utf8')),
            // Shards sit in <dir>/shards (the build tool's output) or directly in <dir> (test fixtures).
            getShard: async (key) => {
                for (const path of [join(dir, 'shards', key), join(dir, key)]) {
                    try {
                        return await readFile(path);
                    } catch (err) {
                        if (err.code !== 'ENOENT') throw err;
                    }
                }
                return null;
            },
        };
    }
    const base = `https://api.apify.com/v2/key-value-stores/${storeId}/records`;
    async function get(key) {
        const url = `${base}/${encodeURIComponent(key)}`;
        for (let attempt = 0; ; attempt++) {
            try {
                const res = await fetchImpl(url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(60000) });
                if (res.status === 404) return null;
                if (!res.ok) throw new HttpError(res.status, url);
                return Buffer.from(await res.arrayBuffer());
            } catch (err) {
                if (attempt >= 4 || (err.status && err.status < 500 && err.status !== 429)) throw err;
                await sleepImpl(1000 * 2 ** attempt);
            }
        }
    }
    return {
        async getMeta() {
            const body = await get('META');
            if (!body) throw new Error('The traffic rank index is not available right now. Please try again later.');
            return JSON.parse(body.toString('utf8'));
        },
        getShard: get,
    };
}
