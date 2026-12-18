import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** A saved real file from test/fixtures. */
export function fixture(name) {
    return readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
}

export function fixturePath(name) {
    return fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
}

/** Tests that run FFmpeg are skipped where it is not installed (it is in the Docker image). */
export const noFfmpeg = spawnSync('ffmpeg', ['-version']).status !== 0;

/** A fetch stub: each URL answers with { body, status, headers }; others get 404. */
export function fetchStub(byUrl, calls = []) {
    return async (url, init) => {
        calls.push({ url, headers: init?.headers ?? {} });
        const r = byUrl[url];
        if (!r) return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } });
        if (r.throw) throw r.throw;
        return new Response(r.body, { status: r.status ?? 200, headers: r.headers ?? { 'content-type': 'application/octet-stream' } });
    };
}

/** In-memory key-value store and dataset for processVideo. */
export function memoryDeps(tmpDir, extra = {}) {
    const files = new Map();
    const rows = [];
    const charges = [];
    return {
        files,
        rows,
        charges,
        deps: {
            tmpDir,
            token: null,
            fontFile: null,
            save: async (key, buffer, contentType) => {
                files.set(key, { buffer, contentType });
                return `https://api.apify.com/v2/key-value-stores/test/records/${key}`;
            },
            emit: async (row) => {
                rows.push(row);
                return { stop: false };
            },
            sceneBudget: () => Infinity,
            chargeScenes: async (count) => {
                charges.push(count);
                return { stop: false };
            },
            ...extra,
        },
    };
}
