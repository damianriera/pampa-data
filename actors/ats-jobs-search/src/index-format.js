import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { createGunzip, gunzipSync, gzipSync } from 'node:zlib';

/** The shared index is a set of gzipped NDJSON shards plus one META record that lists them. */
export const META_KEY = 'META';
export const SHARD_SIZE = 5000;

export const encodeShard = (jobs) => gzipSync(Buffer.from(jobs.map((j) => JSON.stringify(j)).join('\n'), 'utf8'));

export function decodeShard(buf) {
    const text = gunzipSync(buf).toString('utf8');
    return text ? text.split('\n').map((line) => JSON.parse(line)) : [];
}

export const shardKey = (generation, n) => `jobs-${generation}-${String(n).padStart(4, '0')}`;

/** Streams a gzipped NDJSON shard line by line, so a search never holds a whole shard as one string. */
export async function scanShardStream(webStream, onRow) {
    const lines = createInterface({ input: Readable.fromWeb(webStream).pipe(createGunzip()), crlfDelay: Infinity });
    let n = 0;
    for await (const line of lines) {
        if (!line) continue;
        onRow(JSON.parse(line));
        n++;
    }
    return n;
}
