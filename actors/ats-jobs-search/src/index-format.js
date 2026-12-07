import { gunzipSync, gzipSync } from 'node:zlib';

/** The shared index is a set of gzipped NDJSON shards plus one META record that lists them. */
export const META_KEY = 'META';
export const SHARD_SIZE = 20000;

export const encodeShard = (jobs) => gzipSync(Buffer.from(jobs.map((j) => JSON.stringify(j)).join('\n'), 'utf8'));

export function decodeShard(buf) {
    const text = gunzipSync(buf).toString('utf8');
    return text ? text.split('\n').map((line) => JSON.parse(line)) : [];
}

export const shardKey = (generation, n) => `jobs-${generation}-${String(n).padStart(4, '0')}`;
